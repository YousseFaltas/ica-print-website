import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  QueryContext,
} from "@medusajs/framework/utils"
import { ICA_CATALOG_MODULE } from "../modules/ica-catalog"
import IcaCatalogModuleService from "../modules/ica-catalog/service"
import {
  ColorSwatchRecord,
  ProductPrintSpecRecord,
  ResolvedAvailability,
  resolveVariantAvailability,
  VariantPrintConfigRecord,
} from "./ica-catalog-rules"
import { getAvailableStockByVariantId } from "./ica-inventory"
import {
  ICA_QUOTED_UNIT_PRICE_KEY,
  IcaPrintSnapshot,
  PreparationSummary,
  SnapshotImage,
  buildIcaPrintSnapshot,
  isTimingConfirmedOnContact,
  pricesDiffer,
  quantityLimitFor,
  selectMatchingThumbnail,
  summarizePreparation,
  toNumber,
} from "./ica-print-snapshot"

export type IcaLineIssue =
  | "price_changed"
  | "paused"
  | "unavailable"
  | "out_of_stock"
  | "quantity_exceeded"

export type CartLineRow = {
  id: string
  variant_id?: string | null
  quantity?: number | null
  unit_price?: unknown
  title?: string | null
  product_title?: string | null
  product_handle?: string | null
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
}

export type VariantCatalogDetails = {
  variant_id: string
  sku: string | null
  product_id: string
  product_title: string | null
  product_handle: string | null
  config: VariantPrintConfigRecord
  spec: ProductPrintSpecRecord
  colorsById: Map<string, ColorSwatchRecord>
  availability: ResolvedAvailability
  thumbnail: string | null
  current_price: number | null
  combination_variant_ids: string[]
}

type VariantRow = {
  id: string
  sku?: string | null
  product_id?: string | null
  calculated_price?: { calculated_amount?: unknown } | null
  product?: {
    id: string
    title?: string | null
    handle?: string | null
    thumbnail?: string | null
    status?: string | null
  } | null
}

export async function loadVariantCatalogDetails(
  container: MedusaContainer,
  variantIds: string[],
  salesChannelId?: string | null,
  regionId?: string | null
): Promise<Map<string, VariantCatalogDetails>> {
  const result = new Map<string, VariantCatalogDetails>()
  const ids = Array.from(new Set(variantIds.filter(Boolean)))
  if (!ids.length) {
    return result
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const icaCatalogService =
    container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const configs = (await icaCatalogService.listIcaVariantPrintConfigs(
    { variant_id: ids },
    {
      take: null,
      relations: ["region_assignments", "region_assignments.color_swatch"],
    }
  )) as unknown as VariantPrintConfigRecord[]

  if (!configs.length) {
    return result
  }

  const productIds = Array.from(new Set(configs.map((config) => config.product_id)))
  const specs = (await icaCatalogService.listIcaProductPrintSpecs(
    { product_id: productIds },
    { take: null }
  )) as unknown as ProductPrintSpecRecord[]
  const specsByProduct = new Map(specs.map((spec) => [spec.product_id, spec]))

  const productConfigs = (await icaCatalogService.listIcaVariantPrintConfigs(
    { product_id: productIds },
    { take: null }
  )) as unknown as VariantPrintConfigRecord[]
  const combinationIdsByProduct = new Map<string, string[]>()
  for (const config of productConfigs) {
    const list = combinationIdsByProduct.get(config.product_id) ?? []
    list.push(config.variant_id)
    combinationIdsByProduct.set(config.product_id, list)
  }

  const colorIds = Array.from(
    new Set(
      configs.flatMap((config) =>
        (config.region_assignments ?? [])
          .map(
            (assignment) =>
              (assignment as { color_swatch_id?: string }).color_swatch_id ??
              assignment.color_swatch?.id ??
              ""
          )
          .filter(Boolean)
      )
    )
  )
  const colors = colorIds.length
    ? ((await icaCatalogService.listIcaColorSwatches(
        { id: colorIds },
        { take: null }
      )) as unknown as ColorSwatchRecord[])
    : []
  const colorsById = new Map(colors.map((color) => [color.id, color]))

  const { data: variantRows } = await query.graph(
    {
      entity: "product_variant",
      fields: [
        "id",
        "sku",
        "product_id",
        "calculated_price.calculated_amount",
        "product.id",
        "product.title",
        "product.handle",
        "product.thumbnail",
        "product.status",
      ],
      filters: { id: configs.map((config) => config.variant_id) },
      context: {
        calculated_price: QueryContext({
          currency_code: "egp",
          ...(regionId ? { region_id: regionId } : {}),
        }),
      },
    }
  )
  const variantsById = new Map(
    (variantRows as unknown as VariantRow[]).map((variant) => [variant.id, variant])
  )

  const { data: imageRows } = await query.graph({
    entity: "product_image",
    fields: ["id", "url", "rank", "product_id", "variants.id"],
    filters: { product_id: productIds },
  })
  const imagesByProduct = new Map<string, SnapshotImage[]>()
  for (const image of imageRows as unknown as Array<{
    url: string
    rank?: number | null
    product_id: string
    variants?: Array<{ id: string }> | null
  }>) {
    const list = imagesByProduct.get(image.product_id) ?? []
    list.push({
      url: image.url,
      rank: image.rank,
      variant_ids: (image.variants ?? []).map((variant) => variant.id),
    })
    imagesByProduct.set(image.product_id, list)
  }

  const stockByVariantId = await getAvailableStockByVariantId(
    container,
    configs.map((config) => config.variant_id),
    salesChannelId
  )

  for (const config of configs) {
    const spec = specsByProduct.get(config.product_id)
    if (!spec) {
      continue
    }
    const variant = variantsById.get(config.variant_id)
    const availability = resolveVariantAvailability(
      spec,
      config,
      stockByVariantId.get(config.variant_id) ?? 0
    )
    if (variant?.product?.status && variant.product.status !== "published") {
      availability.purchasable = false
      availability.reason = availability.reason ?? "inactive_product"
    }

    const combinationIds = combinationIdsByProduct.get(config.product_id) ?? []
    const productThumbnail = variant?.product?.thumbnail ?? null
    const thumbnail =
      selectMatchingThumbnail(
        imagesByProduct.get(config.product_id) ?? [],
        config.variant_id,
        combinationIds,
        productThumbnail
      ) ?? null

    result.set(config.variant_id, {
      variant_id: config.variant_id,
      sku: variant?.sku ?? null,
      product_id: config.product_id,
      product_title: variant?.product?.title ?? null,
      product_handle: variant?.product?.handle ?? null,
      config,
      spec,
      colorsById,
      availability,
      thumbnail,
      current_price: toNumber(variant?.calculated_price?.calculated_amount),
      combination_variant_ids: combinationIds,
    })
  }

  return result
}

export function snapshotForLine(
  details: VariantCatalogDetails,
  line: Pick<CartLineRow, "quantity" | "unit_price">
): IcaPrintSnapshot {
  const quantity = Number(line.quantity ?? 1)
  return buildIcaPrintSnapshot({
    variantId: details.variant_id,
    sku: details.sku,
    productId: details.product_id,
    productTitle: details.product_title,
    productHandle: details.product_handle,
    config: details.config,
    availability: details.availability,
    colorsById: details.colorsById,
    thumbnail: details.thumbnail,
    unitPrice: details.current_price ?? toNumber(line.unit_price),
    quantity,
  })
}

export type CartReviewLine = {
  line_item_id: string
  variant_id: string | null
  quantity: number
  product_title: string | null
  product_handle: string | null
  is_ica: boolean
  combination_name: string | null
  combination_name_ar: string | null
  regions: IcaPrintSnapshot["regions"]
  thumbnail: string | null
  fulfillment_mode: "ready_to_ship" | "made_to_order" | null
  prep_min_days: number | null
  prep_max_days: number | null
  timing_confirmed_on_contact: boolean
  quantity_limit: number | null
  purchasable: boolean
  quoted_unit_price: number | null
  current_unit_price: number | null
  line_unit_price: number | null
  issues: IcaLineIssue[]
}

export type CartReview = {
  cart_id: string
  currency_code: string
  lines: CartReviewLine[]
  preparation: PreparationSummary
  has_issues: boolean
}

export function quotedUnitPrice(
  metadata: Record<string, unknown> | null | undefined
): number | null {
  return toNumber(metadata?.[ICA_QUOTED_UNIT_PRICE_KEY])
}

export function reviewLine(
  line: CartLineRow,
  details: VariantCatalogDetails | undefined,
  quantityForVariant: number
): CartReviewLine {
  const quantity = Number(line.quantity ?? 0)
  const lineUnitPrice = toNumber(line.unit_price)
  const quoted = quotedUnitPrice(line.metadata) ?? lineUnitPrice

  if (!details) {
    return {
      line_item_id: line.id,
      variant_id: line.variant_id ?? null,
      quantity,
      product_title: line.product_title ?? line.title ?? null,
      product_handle: line.product_handle ?? null,
      is_ica: false,
      combination_name: null,
      combination_name_ar: null,
      regions: [],
      thumbnail: line.thumbnail ?? null,
      fulfillment_mode: null,
      prep_min_days: null,
      prep_max_days: null,
      timing_confirmed_on_contact: false,
      quantity_limit: null,
      purchasable: true,
      quoted_unit_price: quoted,
      current_unit_price: lineUnitPrice,
      line_unit_price: lineUnitPrice,
      issues: [],
    }
  }

  const snapshot = snapshotForLine(details, line)
  const issues: IcaLineIssue[] = []
  const availability = details.availability

  if (!availability.purchasable) {
    if (availability.reason === "paused") {
      issues.push("paused")
    } else if (availability.reason === "out_of_stock") {
      issues.push("out_of_stock")
    } else {
      issues.push("unavailable")
    }
  } else {
    const limit = quantityLimitFor(availability)
    if (quantityForVariant > limit) {
      issues.push("quantity_exceeded")
    }
  }

  const currentPrice = details.current_price ?? lineUnitPrice
  if (pricesDiffer(quoted, currentPrice)) {
    issues.push("price_changed")
  }

  return {
    line_item_id: line.id,
    variant_id: details.variant_id,
    quantity,
    product_title: details.product_title ?? line.product_title ?? null,
    product_handle: details.product_handle ?? line.product_handle ?? null,
    is_ica: true,
    combination_name: snapshot.combination_name,
    combination_name_ar: snapshot.combination_name_ar,
    regions: snapshot.regions,
    thumbnail: snapshot.thumbnail ?? line.thumbnail ?? null,
    fulfillment_mode: snapshot.fulfillment_mode,
    prep_min_days: snapshot.prep_min_days,
    prep_max_days: snapshot.prep_max_days,
    timing_confirmed_on_contact: isTimingConfirmedOnContact(
      snapshot.fulfillment_mode,
      quantityForVariant,
      snapshot.max_mto_quantity
    ),
    quantity_limit: quantityLimitFor(availability),
    purchasable: availability.purchasable,
    quoted_unit_price: quoted,
    current_unit_price: currentPrice,
    line_unit_price: lineUnitPrice,
    issues,
  }
}

export function buildCartReview(
  cart: {
    id: string
    currency_code?: string | null
    items?: CartLineRow[] | null
  },
  detailsByVariant: Map<string, VariantCatalogDetails>
): CartReview {
  const items = cart.items ?? []
  const quantityByVariant = new Map<string, number>()
  for (const item of items) {
    if (item.variant_id) {
      quantityByVariant.set(
        item.variant_id,
        (quantityByVariant.get(item.variant_id) ?? 0) + Number(item.quantity ?? 0)
      )
    }
  }

  const lines = items.map((item) =>
    reviewLine(
      item,
      item.variant_id ? detailsByVariant.get(item.variant_id) : undefined,
      item.variant_id ? quantityByVariant.get(item.variant_id) ?? 0 : Number(item.quantity ?? 0)
    )
  )

  const preparation = summarizePreparation(
    lines
      .filter((line) => line.is_ica && line.fulfillment_mode)
      .map((line) => ({
        mode: line.fulfillment_mode as "ready_to_ship" | "made_to_order",
        prep_min_days: line.prep_min_days,
        prep_max_days: line.prep_max_days,
        timing_confirmed_on_contact: line.timing_confirmed_on_contact,
      }))
  )

  return {
    cart_id: cart.id,
    currency_code: cart.currency_code ?? "egp",
    lines,
    preparation,
    has_issues: lines.some((line) => line.issues.length > 0),
  }
}

export async function loadCartForReview(
  container: MedusaContainer,
  cartId: string
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "currency_code",
      "region_id",
      "sales_channel_id",
      "completed_at",
      "email",
      "shipping_address.country_code",
      "shipping_address.phone",
      "billing_address.country_code",
      "shipping_methods.name",
      "shipping_methods.shipping_option_id",
      "payment_collection.payment_sessions.provider_id",
      "payment_collection.payment_sessions.status",
      "items.id",
      "items.variant_id",
      "items.quantity",
      "items.unit_price",
      "items.title",
      "items.product_title",
      "items.product_handle",
      "items.thumbnail",
      "items.metadata",
    ],
    filters: { id: cartId },
  })

  return (data[0] ?? null) as
    | (Parameters<typeof buildCartReview>[0] & {
        region_id?: string | null
        sales_channel_id?: string | null
        completed_at?: string | Date | null
        shipping_address?: { country_code?: string | null; phone?: string | null } | null
        billing_address?: { country_code?: string | null } | null
        shipping_methods?: Array<{ name?: string | null }> | null
        payment_collection?: {
          payment_sessions?: Array<{ provider_id?: string | null; status?: string | null }> | null
        } | null
      })
    | null
}

export async function reviewCart(
  container: MedusaContainer,
  cartId: string
): Promise<CartReview | null> {
  const cart = await loadCartForReview(container, cartId)
  if (!cart) {
    return null
  }
  const details = await loadVariantCatalogDetails(
    container,
    (cart.items ?? []).map((item) => item.variant_id ?? "").filter(Boolean),
    cart.sales_channel_id,
    cart.region_id
  )
  return buildCartReview(cart, details)
}
