import { z } from "@medusajs/framework/zod"
import { ICA_COLOR_FAMILIES } from "../../../modules/ica-catalog/models/color-swatch"
import { ICA_FULFILLMENT_MODES } from "../../../modules/ica-catalog/models/product-print-spec"

const hexSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Expected #RRGGBB hex color")

export const CreateColorSwatchSchema = z.object({
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  name: z.string().min(1),
  name_ar: z.string().nullable().optional(),
  family: z.enum(ICA_COLOR_FAMILIES),
  hex: hexSchema.nullable().optional(),
  swatch_image_url: z.url().nullable().optional(),
  fallback_hex: hexSchema.nullable().optional(),
  finish: z.string().nullable().optional(),
  finish_ar: z.string().nullable().optional(),
  is_archived: z.boolean().optional(),
})

export type CreateColorSwatchBody = z.infer<typeof CreateColorSwatchSchema>

export const UpdateColorSwatchSchema = z.object({
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case")
    .optional(),
  name: z.string().min(1).optional(),
  name_ar: z.string().nullable().optional(),
  family: z.enum(ICA_COLOR_FAMILIES).optional(),
  hex: hexSchema.nullable().optional(),
  swatch_image_url: z.url().nullable().optional(),
  fallback_hex: hexSchema.nullable().optional(),
  finish: z.string().nullable().optional(),
  finish_ar: z.string().nullable().optional(),
  is_archived: z.boolean().optional(),
})

export type UpdateColorSwatchBody = z.infer<typeof UpdateColorSwatchSchema>

export const ListColorsQuerySchema = z.object({
  include_archived: z.preprocess(
    (val) => (val === "true" ? true : val === "false" ? false : val),
    z.boolean().optional()
  ),
  family: z.enum(ICA_COLOR_FAMILIES).optional(),
})

export type ListColorsQuery = z.infer<typeof ListColorsQuerySchema>

export const UpsertProductPrintSpecSchema = z.object({
  material: z.string().min(1),
  material_ar: z.string().nullable().optional(),
  length_mm: z.number().positive(),
  width_mm: z.number().positive(),
  height_mm: z.number().positive(),
  weight_g: z.number().positive(),
  finish: z.string().nullable().optional(),
  finish_ar: z.string().nullable().optional(),
  care: z.string().nullable().optional(),
  care_ar: z.string().nullable().optional(),
  contents: z.string().nullable().optional(),
  contents_ar: z.string().nullable().optional(),
  assembly: z.string().nullable().optional(),
  assembly_ar: z.string().nullable().optional(),
  piece_count: z.number().int().positive().nullable().optional(),
  intended_use: z.string().nullable().optional(),
  intended_use_ar: z.string().nullable().optional(),
  default_fulfillment_mode: z.enum(ICA_FULFILLMENT_MODES),
  is_active: z.boolean().optional(),
  default_prep_min_days: z.number().int().positive().nullable().optional(),
  default_prep_max_days: z.number().int().positive().nullable().optional(),
})

export type UpsertProductPrintSpecBody = z.infer<
  typeof UpsertProductPrintSpecSchema
>

export const RegionAssignmentSchema = z.object({
  region_name: z.string().min(1),
  region_name_ar: z.string().nullable().optional(),
  color_swatch_id: z.string().min(1),
  rank: z.number().int().min(0).optional(),
})

export const UpsertVariantPrintConfigSchema = z.object({
  combination_name: z.string().min(1),
  combination_name_ar: z.string().nullable().optional(),
  fulfillment_mode_override: z.enum(ICA_FULFILLMENT_MODES).nullable().optional(),
  is_paused: z.boolean().optional(),
  prep_min_days_override: z.number().int().positive().nullable().optional(),
  prep_max_days_override: z.number().int().positive().nullable().optional(),
  max_mto_quantity: z.number().int().positive().nullable().optional(),
  region_assignments: z.array(RegionAssignmentSchema).min(1),
})

export type UpsertVariantPrintConfigBody = z.infer<
  typeof UpsertVariantPrintConfigSchema
>

export const SaveProductCombinationSchema = z.object({
  variant_id: z.string().min(1).optional(),
  combination_name: z.string().min(1),
  combination_name_ar: z.string().nullable().optional(),
  sku: z.string().min(1),
  egp_price: z.number().positive(),
  fulfillment_mode_override: z.enum(ICA_FULFILLMENT_MODES).nullable().optional(),
  is_paused: z.boolean().optional(),
  prep_min_days_override: z.number().int().positive().nullable().optional(),
  prep_max_days_override: z.number().int().positive().nullable().optional(),
  max_mto_quantity: z.number().int().positive().nullable().optional(),
  stocked_quantity: z.number().int().min(0).nullable().optional(),
  image_ids: z.array(z.string().min(1)).optional(),
  region_assignments: z.array(RegionAssignmentSchema).min(1),
})

export type SaveProductCombinationBody = z.infer<
  typeof SaveProductCombinationSchema
>
