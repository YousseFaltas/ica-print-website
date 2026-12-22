import { MedusaError } from "@medusajs/framework/utils"
import {
  ICA_COLOR_FAMILIES,
  IcaColorFamily,
} from "../modules/ica-catalog/models/color-swatch"
import {
  ICA_FULFILLMENT_MODES,
  IcaFulfillmentMode,
} from "../modules/ica-catalog/models/product-print-spec"

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export type ColorSwatchValidationInput = {
  slug: string
  name: string
  name_ar?: string | null
  family: string
  hex?: string | null
  swatch_image_url?: string | null
  fallback_hex?: string | null
  finish?: string | null
  finish_ar?: string | null
  is_archived?: boolean
}

export type ProductPrintSpecValidationInput = {
  material: string
  material_ar?: string | null
  length_mm: number
  width_mm: number
  height_mm: number
  weight_g: number
  piece_count?: number | null
  default_fulfillment_mode: IcaFulfillmentMode
  is_active?: boolean
  default_prep_min_days?: number | null
  default_prep_max_days?: number | null
}

export type RegionAssignmentValidationInput = {
  region_name: string
  region_name_ar?: string | null
  color_swatch_id: string
  rank?: number
}

export type VariantPrintConfigValidationInput = {
  combination_name: string
  combination_name_ar?: string | null
  fulfillment_mode_override?: IcaFulfillmentMode | null
  is_paused?: boolean
  prep_min_days_override?: number | null
  prep_max_days_override?: number | null
  max_mto_quantity?: number | null
  region_assignments: RegionAssignmentValidationInput[]
}

export type ColorSwatchRecord = {
  id: string
  slug: string
  name: string
  name_ar?: string | null
  family: IcaColorFamily
  hex?: string | null
  swatch_image_url?: string | null
  fallback_hex?: string | null
  finish?: string | null
  finish_ar?: string | null
  is_archived: boolean
}

export type ProductPrintSpecRecord = {
  id: string
  product_id: string
  material: string
  material_ar?: string | null
  length_mm: number
  width_mm: number
  height_mm: number
  weight_g: number
  finish?: string | null
  finish_ar?: string | null
  care?: string | null
  care_ar?: string | null
  contents?: string | null
  contents_ar?: string | null
  assembly?: string | null
  assembly_ar?: string | null
  piece_count?: number | null
  intended_use?: string | null
  intended_use_ar?: string | null
  default_fulfillment_mode: IcaFulfillmentMode
  is_active: boolean
  default_prep_min_days?: number | null
  default_prep_max_days?: number | null
}

export type VariantRegionAssignmentRecord = {
  id: string
  region_name: string
  region_name_ar?: string | null
  rank: number
  color_swatch_id?: string
  color_swatch?: ColorSwatchRecord | null
}

export type VariantPrintConfigRecord = {
  id: string
  variant_id: string
  product_id: string
  combination_name: string
  combination_name_ar?: string | null
  fulfillment_mode_override?: IcaFulfillmentMode | null
  is_paused: boolean
  prep_min_days_override?: number | null
  prep_max_days_override?: number | null
  max_mto_quantity?: number | null
  region_assignments?: VariantRegionAssignmentRecord[]
}

export type ResolvedAvailability = {
  mode: IcaFulfillmentMode
  is_paused: boolean
  purchasable: boolean
  reason: "inactive_product" | "paused" | "out_of_stock" | null
  available_stock: number | null
  max_quantity: number | null
  prep_min_days: number | null
  prep_max_days: number | null
}

export type PublicColorSwatchDTO = {
  id: string
  slug: string
  name: string
  name_ar: string | null
  family: IcaColorFamily
  hex: string | null
  swatch_image_url: string | null
  fallback_hex: string | null
  finish: string | null
  finish_ar: string | null
  is_archived: boolean
}

export type PublicRegionAssignmentDTO = {
  id: string
  region_name: string
  region_name_ar: string | null
  rank: number
  color: PublicColorSwatchDTO
}

export type PublicDimensionsCm = {
  length_cm: number
  width_cm: number
  height_cm: number
  formatted: string
}

export type PublicProductPrintSpecDTO = {
  material: string
  material_ar: string | null
  length_mm: number
  width_mm: number
  height_mm: number
  dimensions_cm: PublicDimensionsCm
  weight_g: number
  finish: string | null
  finish_ar: string | null
  care: string | null
  care_ar: string | null
  contents: string | null
  contents_ar: string | null
  assembly: string | null
  assembly_ar: string | null
  piece_count: number | null
  intended_use: string | null
  intended_use_ar: string | null
  default_fulfillment_mode: IcaFulfillmentMode
  is_active: boolean
  default_prep_min_days: number | null
  default_prep_max_days: number | null
}

export type PublicVariantPrintConfigDTO = {
  variant_id: string
  combination_name: string
  combination_name_ar: string | null
  is_multicolor: boolean
  swatch_colors: PublicColorSwatchDTO[]
  regions: PublicRegionAssignmentDTO[]
  availability: ResolvedAvailability
}

export function normalizeRegionName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ")
}

export function mmToCm(mm: number): number {
  return Math.round((mm / 10) * 100) / 100
}

export function formatDimensionsCm(
  lengthMm: number,
  widthMm: number,
  heightMm: number
): PublicDimensionsCm {
  const lengthCm = mmToCm(lengthMm)
  const widthCm = mmToCm(widthMm)
  const heightCm = mmToCm(heightMm)

  return {
    length_cm: lengthCm,
    width_cm: widthCm,
    height_cm: heightCm,
    formatted: `${lengthCm} × ${widthCm} × ${heightCm} cm`,
  }
}

export function validateColorSwatchInput(
  input: ColorSwatchValidationInput
): void {
  const slug = input.slug?.trim()
  if (!slug || !SLUG_RE.test(slug)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Color slug must be lowercase kebab-case alphanumeric (e.g. 'matte-black')."
    )
  }

  if (!input.name?.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Color display name is required."
    )
  }

  if (!ICA_COLOR_FAMILIES.includes(input.family as IcaColorFamily)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid color family '${input.family}'.`
    )
  }

  const hasHex = Boolean(input.hex?.trim())
  const hasImage = Boolean(input.swatch_image_url?.trim())

  if (!hasHex && !hasImage) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A color must define either a hex value or a swatch image URL."
    )
  }

  if (hasHex && !HEX_COLOR_RE.test(input.hex!.trim())) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid hex color '${input.hex}'. Expected #RRGGBB.`
    )
  }

  if (input.fallback_hex?.trim() && !HEX_COLOR_RE.test(input.fallback_hex.trim())) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid fallback hex color '${input.fallback_hex}'. Expected #RRGGBB.`
    )
  }
}

export function validatePrepRange(
  mode: IcaFulfillmentMode,
  minDays: number | null | undefined,
  maxDays: number | null | undefined,
  contextLabel = "made-to-order"
): void {
  const hasMin = minDays !== null && minDays !== undefined
  const hasMax = maxDays !== null && maxDays !== undefined

  if (mode === "made_to_order") {
    if (!hasMin || !hasMax) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Preparation time range (min and max business days) is required for ${contextLabel} items.`
      )
    }
  }

  if (hasMin !== hasMax) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Both minimum and maximum preparation business days must be provided together."
    )
  }

  if (hasMin && hasMax) {
    if (
      !Number.isInteger(minDays) ||
      !Number.isInteger(maxDays) ||
      minDays! < 1 ||
      maxDays! < 1
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Preparation business days must be positive whole numbers."
      )
    }

    if (minDays! > maxDays!) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Minimum preparation days (${minDays}) cannot exceed maximum preparation days (${maxDays}).`
      )
    }
  }
}

export function validateProductPrintSpecInput(
  input: ProductPrintSpecValidationInput
): void {
  if (!input.material?.trim()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Product filament material is required."
    )
  }

  const numericChecks: Array<[string, number]> = [
    ["length_mm", input.length_mm],
    ["width_mm", input.width_mm],
    ["height_mm", input.height_mm],
    ["weight_g", input.weight_g],
  ]

  for (const [field, value] of numericChecks) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Measurement '${field}' must be a positive number.`
      )
    }
  }

  if (
    input.piece_count !== null &&
    input.piece_count !== undefined &&
    (!Number.isInteger(input.piece_count) || input.piece_count < 1)
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "piece_count must be a positive integer."
    )
  }

  if (!ICA_FULFILLMENT_MODES.includes(input.default_fulfillment_mode)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid default_fulfillment_mode '${input.default_fulfillment_mode}'.`
    )
  }

  validatePrepRange(
    input.default_fulfillment_mode,
    input.default_prep_min_days,
    input.default_prep_max_days,
    "product default made-to-order"
  )
}

export function validateVariantRegionAssignments(
  regions: RegionAssignmentValidationInput[],
  validColorsById: Map<string, ColorSwatchRecord>,
  options: { allowArchivedColorIds?: Set<string> } = {}
): void {
  if (!Array.isArray(regions) || regions.length === 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "At least one region color assignment is required per variant."
    )
  }

  const seenRegionNames = new Set<string>()

  for (const region of regions) {
    const trimmed = region.region_name?.trim()
    if (!trimmed) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Every region assignment must have a non-empty region_name."
      )
    }

    const normalized = normalizeRegionName(trimmed)
    if (seenRegionNames.has(normalized)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Duplicate region name '${trimmed}' in variant assignments.`
      )
    }
    seenRegionNames.add(normalized)

    const color = validColorsById.get(region.color_swatch_id)
    if (!color) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Invalid color_swatch_id '${region.color_swatch_id}'.`
      )
    }

    if (
      color.is_archived &&
      !options.allowArchivedColorIds?.has(region.color_swatch_id)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Color '${color.name}' is archived and cannot be assigned to new regions.`
      )
    }
  }
}

export function validateConsistentProductRegionSets(
  variantRegionSets: Array<{
    variantLabel: string
    regionNames: string[]
  }>
): void {
  if (variantRegionSets.length <= 1) {
    return
  }

  const baseline = variantRegionSets[0]
  const baselineNormalized = baseline.regionNames
    .map(normalizeRegionName)
    .sort()

  for (let i = 1; i < variantRegionSets.length; i++) {
    const current = variantRegionSets[i]
    const currentNormalized = current.regionNames
      .map(normalizeRegionName)
      .sort()

    const sameLength = currentNormalized.length === baselineNormalized.length
    const sameValues =
      sameLength &&
      currentNormalized.every((val, idx) => val === baselineNormalized[idx])

    if (!sameValues) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Inconsistent region sets across variants: '${current.variantLabel}' does not match '${baseline.variantLabel}'.`
      )
    }
  }
}

export function resolveFulfillmentSettings(
  productSpec: Pick<
    ProductPrintSpecRecord,
    | "default_fulfillment_mode"
    | "is_active"
    | "default_prep_min_days"
    | "default_prep_max_days"
  >,
  variantConfig: Pick<
    VariantPrintConfigRecord,
    | "fulfillment_mode_override"
    | "is_paused"
    | "prep_min_days_override"
    | "prep_max_days_override"
    | "max_mto_quantity"
  >
): {
  mode: IcaFulfillmentMode
  is_active: boolean
  is_paused: boolean
  prep_min_days: number | null
  prep_max_days: number | null
  max_mto_quantity: number | null
} {
  const mode =
    variantConfig.fulfillment_mode_override ??
    productSpec.default_fulfillment_mode

  const prepMinDays =
    variantConfig.prep_min_days_override ??
    (mode === "made_to_order" ? productSpec.default_prep_min_days ?? null : null)
  const prepMaxDays =
    variantConfig.prep_max_days_override ??
    (mode === "made_to_order" ? productSpec.default_prep_max_days ?? null : null)

  return {
    mode,
    is_active: productSpec.is_active,
    is_paused: variantConfig.is_paused,
    prep_min_days: mode === "made_to_order" ? prepMinDays : null,
    prep_max_days: mode === "made_to_order" ? prepMaxDays : null,
    max_mto_quantity: variantConfig.max_mto_quantity ?? null,
  }
}

export function resolveVariantAvailability(
  productSpec: Pick<
    ProductPrintSpecRecord,
    | "default_fulfillment_mode"
    | "is_active"
    | "default_prep_min_days"
    | "default_prep_max_days"
  >,
  variantConfig: Pick<
    VariantPrintConfigRecord,
    | "fulfillment_mode_override"
    | "is_paused"
    | "prep_min_days_override"
    | "prep_max_days_override"
    | "max_mto_quantity"
  >,
  availableStock: number
): ResolvedAvailability {
  const resolved = resolveFulfillmentSettings(productSpec, variantConfig)
  const normalizedStock = Math.max(0, Math.floor(availableStock))

  if (!resolved.is_active) {
    return {
      mode: resolved.mode,
      is_paused: true,
      purchasable: false,
      reason: "inactive_product",
      available_stock: resolved.mode === "ready_to_ship" ? normalizedStock : null,
      max_quantity: 0,
      prep_min_days: resolved.prep_min_days,
      prep_max_days: resolved.prep_max_days,
    }
  }

  if (resolved.is_paused) {
    return {
      mode: resolved.mode,
      is_paused: true,
      purchasable: false,
      reason: "paused",
      available_stock: resolved.mode === "ready_to_ship" ? normalizedStock : null,
      max_quantity: 0,
      prep_min_days: resolved.prep_min_days,
      prep_max_days: resolved.prep_max_days,
    }
  }

  if (resolved.mode === "ready_to_ship") {
    const purchasable = normalizedStock > 0
    return {
      mode: "ready_to_ship",
      is_paused: false,
      purchasable,
      reason: purchasable ? null : "out_of_stock",
      available_stock: normalizedStock,
      max_quantity: normalizedStock,
      prep_min_days: null,
      prep_max_days: null,
    }
  }

  return {
    mode: "made_to_order",
    is_paused: false,
    purchasable: true,
    reason: null,
    available_stock: null,
    max_quantity: resolved.max_mto_quantity,
    prep_min_days: resolved.prep_min_days,
    prep_max_days: resolved.prep_max_days,
  }
}

export function assertVariantCanBePurchased(
  availability: ResolvedAvailability,
  requestedQuantity: number,
  variantLabel: string
): void {
  if (!Number.isInteger(requestedQuantity) || requestedQuantity < 1) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Quantity for '${variantLabel}' must be at least 1.`
    )
  }

  if (!availability.purchasable) {
    if (availability.reason === "paused") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Variant '${variantLabel}' is currently paused for production.`
      )
    }

    if (availability.reason === "inactive_product") {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Product for '${variantLabel}' is currently inactive.`
      )
    }

    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Variant '${variantLabel}' is out of stock.`
    )
  }

  if (
    availability.mode === "ready_to_ship" &&
    availability.available_stock !== null &&
    requestedQuantity > availability.available_stock
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Only ${availability.available_stock} unit(s) available for ready-to-ship variant '${variantLabel}'.`
    )
  }

  if (
    availability.mode === "made_to_order" &&
    availability.max_quantity !== null &&
    requestedQuantity > availability.max_quantity
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Maximum order quantity for made-to-order variant '${variantLabel}' is ${availability.max_quantity}.`
    )
  }
}

export function toPublicColorSwatch(
  color: ColorSwatchRecord
): PublicColorSwatchDTO {
  return {
    id: color.id,
    slug: color.slug,
    name: color.name,
    name_ar: color.name_ar ?? null,
    family: color.family,
    hex: color.hex ?? null,
    swatch_image_url: color.swatch_image_url ?? null,
    fallback_hex: color.fallback_hex ?? null,
    finish: color.finish ?? null,
    finish_ar: color.finish_ar ?? null,
    is_archived: Boolean(color.is_archived),
  }
}

export function deduplicateSwatchColors(
  orderedRegions: PublicRegionAssignmentDTO[]
): PublicColorSwatchDTO[] {
  const seen = new Set<string>()
  const unique: PublicColorSwatchDTO[] = []

  for (const region of orderedRegions) {
    if (!seen.has(region.color.id)) {
      seen.add(region.color.id)
      unique.push(region.color)
    }
  }

  return unique
}

export function toPublicProductPrintSpec(
  spec: ProductPrintSpecRecord
): PublicProductPrintSpecDTO {
  return {
    material: spec.material,
    material_ar: spec.material_ar ?? null,
    length_mm: spec.length_mm,
    width_mm: spec.width_mm,
    height_mm: spec.height_mm,
    dimensions_cm: formatDimensionsCm(
      spec.length_mm,
      spec.width_mm,
      spec.height_mm
    ),
    weight_g: spec.weight_g,
    finish: spec.finish ?? null,
    finish_ar: spec.finish_ar ?? null,
    care: spec.care ?? null,
    care_ar: spec.care_ar ?? null,
    contents: spec.contents ?? null,
    contents_ar: spec.contents_ar ?? null,
    assembly: spec.assembly ?? null,
    assembly_ar: spec.assembly_ar ?? null,
    piece_count: spec.piece_count ?? null,
    intended_use: spec.intended_use ?? null,
    intended_use_ar: spec.intended_use_ar ?? null,
    default_fulfillment_mode: spec.default_fulfillment_mode,
    is_active: spec.is_active,
    default_prep_min_days: spec.default_prep_min_days ?? null,
    default_prep_max_days: spec.default_prep_max_days ?? null,
  }
}

export function toPublicVariantPrintConfig(
  productSpec: ProductPrintSpecRecord,
  variantConfig: VariantPrintConfigRecord,
  colorsById: Map<string, ColorSwatchRecord>,
  availableStock: number
): PublicVariantPrintConfigDTO {
  const sortedAssignments = [...(variantConfig.region_assignments ?? [])].sort(
    (a, b) => a.rank - b.rank
  )

  const regions: PublicRegionAssignmentDTO[] = sortedAssignments
    .map((assignment) => {
      const color =
        assignment.color_swatch ??
        (assignment.color_swatch_id
          ? colorsById.get(assignment.color_swatch_id)
          : undefined)

      if (!color) {
        return null
      }

      return {
        id: assignment.id,
        region_name: assignment.region_name,
        region_name_ar: assignment.region_name_ar ?? null,
        rank: assignment.rank,
        color: toPublicColorSwatch(color),
      }
    })
    .filter((item): item is PublicRegionAssignmentDTO => item !== null)

  const swatchColors = deduplicateSwatchColors(regions)
  const availability = resolveVariantAvailability(
    productSpec,
    variantConfig,
    availableStock
  )

  return {
    variant_id: variantConfig.variant_id,
    combination_name: variantConfig.combination_name,
    combination_name_ar: variantConfig.combination_name_ar ?? null,
    is_multicolor: swatchColors.length >= 2,
    swatch_colors: swatchColors,
    regions,
    availability,
  }
}

export function getInventoryFlagsForMode(mode: IcaFulfillmentMode): {
  manage_inventory: boolean
  allow_backorder: boolean
} {
  if (mode === "ready_to_ship") {
    return {
      manage_inventory: true,
      allow_backorder: false,
    }
  }

  return {
    manage_inventory: true,
    allow_backorder: true,
  }
}
