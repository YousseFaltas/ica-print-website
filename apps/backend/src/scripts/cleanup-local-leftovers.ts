/**
 * Development-only cleanup of leftover starter data, sample manufacturing
 * files, local test orders, and starter shipping options.
 *
 * Keeps the ICA fixture catalog, Egypt/EGP/COD setup, and the single
 * "Shipping arranged upon confirmation" option.
 *
 * Refuses to run when NODE_ENV === "production".
 * Re-running is idempotent.
 *
 * Run with:
 *   cd apps/backend && pnpm exec medusa exec ./src/scripts/cleanup-local-leftovers.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  deleteCustomersWorkflow,
  deleteProductCategoriesWorkflow,
  deleteProductOptionsWorkflow,
  deleteProductsWorkflow,
  deleteReservationsWorkflow,
} from "@medusajs/medusa/core-flows"
import { removeStarterShippingLeftovers } from "../lib/ica-starter-leftovers"
import { getManufacturingStorage } from "../lib/ica-manufacturing-storage"
import { ICA_CATALOG_MODULE } from "../modules/ica-catalog"
import IcaCatalogModuleService from "../modules/ica-catalog/service"
import { ICA_MANUFACTURING_MODULE } from "../modules/ica-manufacturing"
import IcaManufacturingModuleService from "../modules/ica-manufacturing/service"

const STARTER_PRODUCT_HANDLES = [
  "t-shirt",
  "sweatshirt",
  "sweatpants",
  "shorts",
] as const

const STARTER_CATEGORY_HANDLES = [
  "shirts",
  "sweatshirts",
  "pants",
  "merch",
] as const

const LEFTOVER_EMAILS = [
  "youssef.y.faltas@gmail.com",
  "johnemile23@gmail.com",
  "phase6@example.com",
  "phase7-en@example.com",
  "phase8@example.com",
] as const

type ProductRow = {
  id: string
  handle?: string | null
  options?: Array<{ id?: string | null; title?: string | null }> | null
}

type CategoryRow = {
  id: string
  handle?: string | null
}

type OptionRow = {
  id: string
  title?: string | null
}

type OrderRow = {
  id: string
  email?: string | null
  items?: Array<{ id?: string | null }> | null
}

type CartRow = {
  id: string
  email?: string | null
}

type CustomerRow = {
  id: string
  email?: string | null
}

type ReservationRow = {
  id: string
  line_item_id?: string | null
}

type AuthIdentityRow = {
  id: string
  app_metadata?: {
    customer_id?: string | null
    user_id?: string | null
  } | null
}

function isLeftoverEmail(email?: string | null) {
  return LEFTOVER_EMAILS.includes(
    (email ?? "").toLowerCase() as (typeof LEFTOVER_EMAILS)[number]
  )
}

export default async function cleanupLocalLeftovers({ container }: ExecArgs) {
  if (process.env.NODE_ENV === "production") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Local leftover cleanup must never run in production."
    )
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const orderService = container.resolve(Modules.ORDER)
  const cartService = container.resolve(Modules.CART)
  const authService = container.resolve(Modules.AUTH)
  const manufacturingService =
    container.resolve<IcaManufacturingModuleService>(ICA_MANUFACTURING_MODULE)
  const catalogService =
    container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
  const storage = getManufacturingStorage()

  const orderLinks = await manufacturingService.listIcaOrderManufacturingRevisions(
    {},
    { take: 500 }
  )
  if (orderLinks.length) {
    await manufacturingService.deleteIcaOrderManufacturingRevisions(
      orderLinks.map((link) => link.id)
    )
    logger.info(`Removed ${orderLinks.length} sample order manufacturing link(s).`)
  }

  const revisions = await manufacturingService.listIcaManufacturingRevisions(
    {},
    { take: 500 }
  )
  for (const revision of revisions) {
    if (revision.stl_object_key) {
      await storage.remove(revision.stl_object_key)
    }
  }
  if (revisions.length) {
    await manufacturingService.deleteIcaManufacturingRevisions(
      revisions.map((revision) => revision.id)
    )
    logger.info(`Removed ${revisions.length} sample manufacturing revision(s).`)
  }

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "email", "items.id"],
    pagination: { take: 500 },
  })

  const leftoverOrders = (orders as OrderRow[]).filter((order) =>
    isLeftoverEmail(order.email)
  )
  const leftoverLineItemIds = leftoverOrders.flatMap((order) =>
    (order.items ?? [])
      .map((item) => item.id)
      .filter((id): id is string => Boolean(id))
  )

  if (leftoverLineItemIds.length) {
    const { data: reservations } = await query.graph({
      entity: "reservation",
      fields: ["id", "line_item_id"],
      pagination: { take: 1000 },
    })

    const reservationIds = (reservations as ReservationRow[])
      .filter(
        (reservation) =>
          reservation.line_item_id &&
          leftoverLineItemIds.includes(reservation.line_item_id)
      )
      .map((reservation) => reservation.id)

    if (reservationIds.length) {
      await deleteReservationsWorkflow(container).run({
        input: { ids: reservationIds },
      })
      logger.info(`Removed ${reservationIds.length} leftover reservation(s).`)
    }
  }

  if (leftoverOrders.length) {
    await orderService.softDeleteOrders(leftoverOrders.map((order) => order.id))
    logger.info(`Removed ${leftoverOrders.length} local test order(s).`)
  }

  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["id", "email"],
    pagination: { take: 500 },
  })

  const leftoverCartIds = (carts as CartRow[])
    .filter((cart) => !cart.email || isLeftoverEmail(cart.email))
    .map((cart) => cart.id)

  if (leftoverCartIds.length) {
    await cartService.softDeleteCarts(leftoverCartIds)
    logger.info(`Removed ${leftoverCartIds.length} local test cart(s).`)
  }

  const { data: customers } = await query.graph({
    entity: "customer",
    fields: ["id", "email"],
    pagination: { take: 500 },
  })

  const leftoverCustomers = (customers as CustomerRow[]).filter((customer) =>
    isLeftoverEmail(customer.email)
  )
  const leftoverCustomerIds = leftoverCustomers.map((customer) => customer.id)

  if (leftoverCustomerIds.length) {
    await deleteCustomersWorkflow(container).run({
      input: { ids: leftoverCustomerIds },
    })
    logger.info(`Removed ${leftoverCustomerIds.length} local test customer(s).`)

    const { data: authIdentities } = await query.graph({
      entity: "auth_identity",
      fields: ["id", "app_metadata"],
      pagination: { take: 500 },
    })

    const leftoverAuthIds = (authIdentities as AuthIdentityRow[])
      .filter(
        (identity) =>
          identity.app_metadata?.customer_id &&
          leftoverCustomerIds.includes(identity.app_metadata.customer_id)
      )
      .map((identity) => identity.id)

    if (leftoverAuthIds.length) {
      await authService.deleteAuthIdentities(leftoverAuthIds)
      logger.info(
        `Removed ${leftoverAuthIds.length} leftover customer auth identity(s).`
      )
    }
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    pagination: { take: 500 },
  })

  const starterProductIds = (products as ProductRow[])
    .filter((product) =>
      STARTER_PRODUCT_HANDLES.includes(
        product.handle as (typeof STARTER_PRODUCT_HANDLES)[number]
      )
    )
    .map((product) => product.id)

  if (starterProductIds.length) {
    await deleteProductsWorkflow(container).run({
      input: { ids: starterProductIds },
    })
    logger.info(`Removed ${starterProductIds.length} starter product(s).`)
  }

  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
    pagination: { take: 500 },
  })

  const starterCategoryIds = (categories as CategoryRow[])
    .filter((category) =>
      STARTER_CATEGORY_HANDLES.includes(
        category.handle as (typeof STARTER_CATEGORY_HANDLES)[number]
      )
    )
    .map((category) => category.id)

  if (starterCategoryIds.length) {
    await deleteProductCategoriesWorkflow(container).run({
      input: starterCategoryIds,
    })
    logger.info(`Removed ${starterCategoryIds.length} starter category(s).`)
  }

  const { data: remainingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "options.id", "options.title"],
    pagination: { take: 500 },
  })

  const usedOptionIds = new Set(
    (remainingProducts as ProductRow[]).flatMap((product) =>
      (product.options ?? [])
        .map((option) => option.id)
        .filter((id): id is string => Boolean(id))
    )
  )

  const { data: options } = await query.graph({
    entity: "product_option",
    fields: ["id", "title"],
    pagination: { take: 500 },
  })

  const unusedSizeOptionIds = (options as OptionRow[])
    .filter(
      (option) => option.title === "Size" && !usedOptionIds.has(option.id)
    )
    .map((option) => option.id)

  if (unusedSizeOptionIds.length) {
    await deleteProductOptionsWorkflow(container).run({
      input: { ids: unusedSizeOptionIds },
    })
    logger.info("Removed unused starter Size option.")
  }

  await removeStarterShippingLeftovers(container)

  const remainingColors = await catalogService.listIcaColorSwatches()

  logger.info(
    `Local leftover cleanup complete. Remaining color swatches: ${remainingColors.length}.`
  )
}
