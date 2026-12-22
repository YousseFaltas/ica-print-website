import { model } from "@medusajs/framework/utils"

export const ICA_FULFILLMENT_MODES = [
  "ready_to_ship",
  "made_to_order",
] as const

export type IcaFulfillmentMode = (typeof ICA_FULFILLMENT_MODES)[number]

const IcaProductPrintSpec = model
  .define("ica_product_print_spec", {
    id: model.id({ prefix: "icaps" }).primaryKey(),
    product_id: model.text(),
    material: model.text(),
    material_ar: model.text().nullable(),
    length_mm: model.float(),
    width_mm: model.float(),
    height_mm: model.float(),
    weight_g: model.float(),
    finish: model.text().nullable(),
    finish_ar: model.text().nullable(),
    care: model.text().nullable(),
    care_ar: model.text().nullable(),
    contents: model.text().nullable(),
    contents_ar: model.text().nullable(),
    assembly: model.text().nullable(),
    assembly_ar: model.text().nullable(),
    piece_count: model.number().nullable(),
    intended_use: model.text().nullable(),
    intended_use_ar: model.text().nullable(),
    default_fulfillment_mode: model
      .enum([...ICA_FULFILLMENT_MODES])
      .default("made_to_order"),
    is_active: model.boolean().default(true),
    default_prep_min_days: model.number().nullable(),
    default_prep_max_days: model.number().nullable(),
  })
  .indexes([
    {
      name: "IDX_ica_product_print_spec_product_id_unique",
      on: ["product_id"],
      unique: true,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_product_print_spec_is_active",
      on: ["is_active"],
      unique: false,
      where: "deleted_at IS NULL",
    },
  ])

export default IcaProductPrintSpec
