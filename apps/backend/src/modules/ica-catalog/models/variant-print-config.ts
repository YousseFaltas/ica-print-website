import { model } from "@medusajs/framework/utils"
import { ICA_FULFILLMENT_MODES } from "./product-print-spec"
import IcaVariantRegionAssignment from "./variant-region-assignment"

const IcaVariantPrintConfig = model
  .define("ica_variant_print_config", {
    id: model.id({ prefix: "icavc" }).primaryKey(),
    variant_id: model.text(),
    product_id: model.text(),
    combination_name: model.text(),
    combination_name_ar: model.text().nullable(),
    fulfillment_mode_override: model.enum([...ICA_FULFILLMENT_MODES]).nullable(),
    is_paused: model.boolean().default(false),
    prep_min_days_override: model.number().nullable(),
    prep_max_days_override: model.number().nullable(),
    max_mto_quantity: model.number().nullable(),
    region_assignments: model.hasMany(() => IcaVariantRegionAssignment, {
      mappedBy: "variant_print_config",
    }),
  })
  .cascades({
    delete: ["region_assignments"],
  })
  .indexes([
    {
      name: "IDX_ica_variant_print_config_variant_id_unique",
      on: ["variant_id"],
      unique: true,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_variant_print_config_product_id",
      on: ["product_id"],
      unique: false,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_variant_print_config_is_paused",
      on: ["is_paused"],
      unique: false,
      where: "deleted_at IS NULL",
    },
  ])

export default IcaVariantPrintConfig
