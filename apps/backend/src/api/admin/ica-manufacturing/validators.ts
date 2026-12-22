import { z } from "@medusajs/framework/zod"

const optionalNumber = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) {
    return null
  }
  return typeof value === "string" ? Number(value) : value
}, z.number().nonnegative().nullable())

const FilamentSchema = z.object({
  name: z.string().trim().min(1),
  color_swatch_id: z.string().nullable().optional().default(null),
  grams: z.number().nonnegative(),
  cost_egp: z.number().nonnegative(),
})

const filamentsField = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value ?? []
  }
  if (!value.trim()) {
    return []
  }
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}, z.array(FilamentSchema))

export const CreateManufacturingRevisionSchema = z
  .object({
    variant_id: z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : null)),
    design_version: z.string().trim().min(1, "A design version is required"),
    print_duration_minutes: optionalNumber.optional(),
    filaments: filamentsField,
    total_production_cost_egp: optionalNumber.optional(),
    notes: z.string().nullable().optional(),
    stl_object_key: z.string().optional(),
  })
  .strict()

export type CreateManufacturingRevisionBody = z.infer<
  typeof CreateManufacturingRevisionSchema
>
