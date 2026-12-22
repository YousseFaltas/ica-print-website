import {
  ColorSwatchRecord,
  ProductPrintSpecRecord,
  ResolvedAvailability,
  VariantPrintConfigRecord,
} from "./ica-catalog-rules"

export const ICA_PRINT_SNAPSHOT_KEY = "ica_print_snapshot"
export const ICA_QUOTED_UNIT_PRICE_KEY = "ica_quoted_unit_price"
export const ICA_SHIPPING_OPTION_NAME = "Shipping arranged upon confirmation"
export const ICA_COD_PROVIDER_ID = "pp_system_default"
export const ICA_MAX_LINE_ITEM_QUANTITY = 100

export type IcaSnapshotColor = {
  id: string
  name: string
  name_ar: string | null
  hex: string | null
  swatch_image_url: string | null
  fallback_hex: string | null
}

export type IcaSnapshotRegion = {
  region_name: string
  region_name_ar: string | null
  rank: number
  color: IcaSnapshotColor
}

export type IcaPrintSnapshot = {
  version: 1
  variant_id: string
  sku: string | null
  product_id: string
  product_title: string | null
  product_handle: string | null
  combination_name: string
  combination_name_ar: string | null
  regions: IcaSnapshotRegion[]
  fulfillment_mode: "ready_to_ship" | "made_to_order"
  prep_min_days: number | null
  prep_max_days: number | null
  max_mto_quantity: number | null
  timing_confirmed_on_contact: boolean
  thumbnail: string | null
  unit_price: number | null
  quantity: number
  currency_code: "egp"
}

export type SnapshotImage = {
  url: string
  rank?: number | null
  variant_ids: string[]
}

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null
  }
  if (typeof value === "object" && value !== null && "numeric" in value) {
    return toNumber((value as { numeric: unknown }).numeric)
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * Chooses the image that matches a combination: the first image assigned to
 * that variant, otherwise the first image that is not assigned to any ICA
 * combination of the product, otherwise the product thumbnail.
 */
export function selectMatchingThumbnail(
  images: SnapshotImage[],
  variantId: string,
  combinationVariantIds: string[],
  productThumbnail: string | null
): string | null {
  const sorted = [...images].sort(
    (a, b) => Number(a.rank ?? 0) - Number(b.rank ?? 0)
  )
  const assigned = sorted.find((image) => image.variant_ids.includes(variantId))
  if (assigned) {
    return assigned.url
  }

  const combinationIds = new Set(combinationVariantIds)
  const neutral = sorted.find(
    (image) => !image.variant_ids.some((id) => combinationIds.has(id))
  )
  if (neutral) {
    return neutral.url
  }

  return productThumbnail ?? null
}

export function isTimingConfirmedOnContact(
  mode: string,
  quantity: number,
  maxMtoQuantity: number | null | undefined
): boolean {
  return (
    mode === "made_to_order" &&
    maxMtoQuantity !== null &&
    maxMtoQuantity !== undefined &&
    maxMtoQuantity > 0 &&
    quantity >= maxMtoQuantity
  )
}

export function buildIcaPrintSnapshot(input: {
  variantId: string
  sku: string | null
  productId: string
  productTitle: string | null
  productHandle: string | null
  config: VariantPrintConfigRecord
  availability: ResolvedAvailability
  colorsById: Map<string, ColorSwatchRecord>
  thumbnail: string | null
  unitPrice: number | null
  quantity: number
}): IcaPrintSnapshot {
  const regions = [...(input.config.region_assignments ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .map((assignment) => {
      const colorId = (assignment as { color_swatch_id?: string }).color_swatch_id
      const color =
        assignment.color_swatch ?? (colorId ? input.colorsById.get(colorId) : undefined)
      if (!color) {
        return null
      }
      return {
        region_name: assignment.region_name,
        region_name_ar: assignment.region_name_ar ?? null,
        rank: assignment.rank,
        color: {
          id: color.id,
          name: color.name,
          name_ar: color.name_ar ?? null,
          hex: color.hex ?? null,
          swatch_image_url: color.swatch_image_url ?? null,
          fallback_hex: color.fallback_hex ?? null,
        },
      }
    })
    .filter((region): region is IcaSnapshotRegion => region !== null)

  return {
    version: 1,
    variant_id: input.variantId,
    sku: input.sku,
    product_id: input.productId,
    product_title: input.productTitle,
    product_handle: input.productHandle,
    combination_name: input.config.combination_name,
    combination_name_ar: input.config.combination_name_ar ?? null,
    regions,
    fulfillment_mode: input.availability.mode,
    prep_min_days: input.availability.prep_min_days,
    prep_max_days: input.availability.prep_max_days,
    max_mto_quantity: input.config.max_mto_quantity ?? null,
    timing_confirmed_on_contact: isTimingConfirmedOnContact(
      input.availability.mode,
      input.quantity,
      input.config.max_mto_quantity
    ),
    thumbnail: input.thumbnail,
    unit_price: input.unitPrice,
    quantity: input.quantity,
    currency_code: "egp",
  }
}

export function readIcaPrintSnapshot(
  metadata: Record<string, unknown> | null | undefined
): IcaPrintSnapshot | null {
  const value = metadata?.[ICA_PRINT_SNAPSHOT_KEY]
  if (!value || typeof value !== "object") {
    return null
  }
  const snapshot = value as Partial<IcaPrintSnapshot>
  if (typeof snapshot.variant_id !== "string" || !Array.isArray(snapshot.regions)) {
    return null
  }
  return snapshot as IcaPrintSnapshot
}

export type PreparationLine = {
  mode: "ready_to_ship" | "made_to_order"
  prep_min_days: number | null
  prep_max_days: number | null
  timing_confirmed_on_contact: boolean
}

export type PreparationSummary = {
  has_ready_to_ship: boolean
  has_made_to_order: boolean
  mixed: boolean
  prep_min_days: number | null
  prep_max_days: number | null
  timing_confirmed_on_contact: boolean
}

export function summarizePreparation(lines: PreparationLine[]): PreparationSummary {
  const hasReady = lines.some((line) => line.mode === "ready_to_ship")
  const mto = lines.filter((line) => line.mode === "made_to_order")
  let minDays: number | null = null
  let maxDays: number | null = null

  for (const line of mto) {
    if (line.prep_max_days !== null && (maxDays === null || line.prep_max_days > maxDays)) {
      maxDays = line.prep_max_days
      minDays = line.prep_min_days
    }
  }

  return {
    has_ready_to_ship: hasReady,
    has_made_to_order: mto.length > 0,
    mixed: hasReady && mto.length > 0,
    prep_min_days: minDays,
    prep_max_days: maxDays,
    timing_confirmed_on_contact: mto.some((line) => line.timing_confirmed_on_contact),
  }
}

export function pricesDiffer(
  quoted: number | null | undefined,
  current: number | null | undefined
): boolean {
  if (quoted === null || quoted === undefined || current === null || current === undefined) {
    return false
  }
  return Math.abs(quoted - current) > 0.0001
}

export function quantityLimitFor(
  availability: ResolvedAvailability,
  cap = ICA_MAX_LINE_ITEM_QUANTITY
): number {
  if (!availability.purchasable) {
    return 0
  }
  if (availability.mode === "ready_to_ship") {
    return Math.max(
      0,
      Math.min(availability.available_stock ?? availability.max_quantity ?? 0, cap)
    )
  }
  if (availability.max_quantity && availability.max_quantity > 0) {
    return Math.min(availability.max_quantity, cap)
  }
  return cap
}

export type { ProductPrintSpecRecord }
