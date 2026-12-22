import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { MedusaContainer } from "@medusajs/framework/types"
import {
  addToCartWorkflow,
  completeCartWorkflow,
  updateLineItemInCartWorkflow,
} from "@medusajs/medusa/core-flows"
import { ICA_CATALOG_MODULE } from "../../modules/ica-catalog"
import IcaCatalogModuleService from "../../modules/ica-catalog/service"
import {
  assertVariantCanBePurchased,
  ProductPrintSpecRecord,
  resolveVariantAvailability,
  VariantPrintConfigRecord,
} from "../../lib/ica-catalog-rules"
import { getAvailableStockByVariantId } from "../../lib/ica-inventory"

type CartLike = {
  id?: string
  sales_channel_id?: string | null
  items?: Array<{
    id?: string
    variant_id?: string | null
    quantity?: number | null
    title?: string | null
    variant_title?: string | null
  }> | null
}

async function validateVariantQuantitiesForCart(
  container: MedusaContainer,
  requestedByVariantId: Map<string, number>,
  salesChannelId?: string | null
): Promise<void> {
  const variantIds = Array.from(requestedByVariantId.keys())
  if (variantIds.length === 0) {
    return
  }

  const icaCatalogService =
    container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const variantConfigs = await icaCatalogService.listIcaVariantPrintConfigs({
    variant_id: variantIds,
  })

  if (variantConfigs.length === 0) {
    return
  }

  const productIds = Array.from(
    new Set(variantConfigs.map((c) => c.product_id))
  )
  const productSpecs = await icaCatalogService.listIcaProductPrintSpecs({
    product_id: productIds,
  })
  const specsByProductId = new Map(productSpecs.map((s) => [s.product_id, s]))

  const stockByVariantId = await getAvailableStockByVariantId(
    container,
    variantConfigs.map((c) => c.variant_id),
    salesChannelId
  )

  for (const config of variantConfigs) {
    const requestedQty = requestedByVariantId.get(config.variant_id) ?? 0
    if (requestedQty <= 0) {
      continue
    }

    const spec = specsByProductId.get(config.product_id)
    if (!spec) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Product print specification is missing for variant '${config.combination_name}'.`
      )
    }

    const availableStock = stockByVariantId.get(config.variant_id) ?? 0
    const availability = resolveVariantAvailability(
      spec as unknown as ProductPrintSpecRecord,
      config as unknown as VariantPrintConfigRecord,
      availableStock
    )

    assertVariantCanBePurchased(
      availability,
      requestedQty,
      config.combination_name
    )
  }
}

addToCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  const cartData = cart as CartLike | undefined
  const requestedByVariantId = new Map<string, number>()

  for (const existing of cartData?.items ?? []) {
    if (existing.variant_id && existing.quantity) {
      requestedByVariantId.set(
        existing.variant_id,
        (requestedByVariantId.get(existing.variant_id) ?? 0) +
          Number(existing.quantity)
      )
    }
  }

  for (const item of input.items ?? []) {
    if (!item.variant_id) {
      continue
    }
    const qty = Number(item.quantity ?? 0)
    requestedByVariantId.set(
      item.variant_id,
      (requestedByVariantId.get(item.variant_id) ?? 0) + qty
    )
  }

  await validateVariantQuantitiesForCart(
    container,
    requestedByVariantId,
    cartData?.sales_channel_id
  )

  return new StepResponse(undefined)
})

updateLineItemInCartWorkflow.hooks.validate(
  async ({ input, cart }, { container }) => {
    const cartData = cart as CartLike | undefined
    const targetItem = (cartData?.items ?? []).find(
      (i) => i.id === input.item_id
    )

    if (!targetItem?.variant_id) {
      return new StepResponse(undefined)
    }

    const newQty =
      input.update.quantity !== undefined
        ? Number(input.update.quantity)
        : Number(targetItem.quantity ?? 0)

    if (newQty <= 0) {
      return new StepResponse(undefined)
    }

    const requestedByVariantId = new Map<string, number>()

    for (const item of cartData?.items ?? []) {
      if (item.variant_id !== targetItem.variant_id) {
        continue
      }
      const qty = item.id === targetItem.id ? newQty : Number(item.quantity ?? 0)
      requestedByVariantId.set(
        item.variant_id,
        (requestedByVariantId.get(item.variant_id) ?? 0) + qty
      )
    }

    await validateVariantQuantitiesForCart(
      container,
      requestedByVariantId,
      cartData?.sales_channel_id
    )

    return new StepResponse(undefined)
  }
)

completeCartWorkflow.hooks.validate(async ({ cart }, { container }) => {
  // Read-only validation only; never mutate cart in completeCartWorkflow hooks.
  const cartData = cart as CartLike | undefined
  const checkout = cart as
    | {
        currency_code?: string | null
        shipping_address?: { country_code?: string | null; phone?: string | null } | null
      }
    | undefined

  if (checkout?.currency_code && checkout.currency_code.toLowerCase() !== "egp") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Orders can only be placed in EGP."
    )
  }

  if (
    checkout?.shipping_address?.country_code &&
    checkout.shipping_address.country_code.toLowerCase() !== "eg"
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Orders can only be shipped to Egypt."
    )
  }

  if (checkout?.shipping_address && !checkout.shipping_address.phone?.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A phone or WhatsApp number is required so we can contact you about your order."
    )
  }

  const requestedByVariantId = new Map<string, number>()

  for (const item of cartData?.items ?? []) {
    if (!item.variant_id || !item.quantity) {
      continue
    }
    requestedByVariantId.set(
      item.variant_id,
      (requestedByVariantId.get(item.variant_id) ?? 0) + Number(item.quantity)
    )
  }

  await validateVariantQuantitiesForCart(
    container,
    requestedByVariantId,
    cartData?.sales_channel_id
  )

  return new StepResponse(undefined)
})
