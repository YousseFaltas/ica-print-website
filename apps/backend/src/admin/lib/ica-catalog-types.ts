export const ICA_COLOR_FAMILIES = [
  "black",
  "white",
  "gray",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "brown",
  "beige",
  "gold",
  "silver",
  "bronze",
  "transparent",
  "multicolor",
] as const

export type IcaColorFamily = (typeof ICA_COLOR_FAMILIES)[number]

export type IcaFulfillmentMode = "ready_to_ship" | "made_to_order"

export type AdminColorSwatch = {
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
  reference_count: number
}

export type PublicColorRef = {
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
}

export type PublicProductPrintSpec = {
  id: string
  product_id: string
  material: string
  material_ar: string | null
  length_mm: number
  width_mm: number
  height_mm: number
  dimensions_cm: {
    length_cm: number
    width_cm: number
    height_cm: number
    formatted: string
  }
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

export type PublicRegionAssignment = {
  id: string
  region_name: string
  region_name_ar: string | null
  rank: number
  color: PublicColorRef
}

export type PublicVariantPrintConfig = {
  id: string
  variant_id: string
  combination_name: string
  combination_name_ar: string | null
  is_multicolor: boolean
  regions: PublicRegionAssignment[]
  swatch_colors: PublicColorRef[]
  availability: {
    mode: IcaFulfillmentMode
    purchasable: boolean
    reason: "available" | "paused" | "inactive" | "out_of_stock"
    available_stock: number
    max_quantity: number | null
    prep_min_days: number | null
    prep_max_days: number | null
  }
}

export type AdminProductVariantRow = {
  variant_id: string
  title: string
  sku: string | null
  egp_price: number | null
  thumbnail: string | null
  image_ids: string[]
  stocked_quantity: number
  available_stock: number
  fulfillment_mode_override: IcaFulfillmentMode | null
  prep_min_days_override: number | null
  prep_max_days_override: number | null
  max_mto_quantity: number | null
  is_paused: boolean
  print_config: PublicVariantPrintConfig | null
}

export type AdminProductPrintSpecResponse = {
  product_id: string
  product_status: string
  product_options: Array<{ id: string; title: string }>
  product_images: Array<{ id: string; url: string }>
  print_spec: PublicProductPrintSpec | null
  variants: AdminProductVariantRow[]
}

export function slugifyColorName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function mmToCmDisplay(
  lengthMm: number,
  widthMm: number,
  heightMm: number
): string {
  const fmt = (mm: number) => Math.round((mm / 10) * 100) / 100
  return `${fmt(lengthMm)} × ${fmt(widthMm)} × ${fmt(heightMm)} cm`
}

export function deduplicateSwatchesById<T extends { id: string }>(
  colors: T[]
): T[] {
  const seen = new Set<string>()
  const unique: T[] = []
  for (const color of colors) {
    if (!seen.has(color.id)) {
      seen.add(color.id)
      unique.push(color)
    }
  }
  return unique
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const msg = (error as { message?: unknown }).message
    if (typeof msg === "string" && msg.trim().length > 0) {
      return msg
    }
  }
  return fallback
}

export const ICA_DESCRIPTION_TEMPLATE = `Use & Overview
Briefly explain what this 3D-printed object is made for and where it works best.

What Fits / Capacity
Describe what items, sizes, or uses it holds (e.g., pens, desk accessories, stems).

Dimensions & Weight
Printed size: L × W × H cm | Weight: ___ g

Material & Finish
Printed in PLA with a clean matte/silk finish. Subtle layer lines are a normal part of 3D printing.

What's Included
1 × [Item name] (no assembly required).

Care Instructions
Wipe gently with a dry or slightly damp cloth. Keep away from direct sunlight, dishwashers, and high heat above 50°C.`

export const ICA_PHOTO_GUIDANCE = [
  "Thumbnail: Upload a clean, well-lit hero photo showing the full object clearly against a clutter-free background.",
  "Neutral / Shared Photos: Leave angle shots, scale-in-hand photos, or size comparison images unassigned to any variant so they appear for every combination.",
  "Combination-Specific Photos: Upload color-specific shots to the product Media section, then assign each shot to its exact combination below. Customers will never see another combination's photo.",
]
