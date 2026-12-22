import { model } from "@medusajs/framework/utils"
import IcaColorSwatch from "./color-swatch"
import IcaVariantPrintConfig from "./variant-print-config"

const IcaVariantRegionAssignment = model
  .define("ica_variant_region_assignment", {
    id: model.id({ prefix: "icara" }).primaryKey(),
    variant_print_config: model.belongsTo(() => IcaVariantPrintConfig, {
      mappedBy: "region_assignments",
    }),
    color_swatch: model.belongsTo(() => IcaColorSwatch, {
      mappedBy: "region_assignments",
    }),
    region_name: model.text(),
    region_name_ar: model.text().nullable(),
    rank: model.number().default(0),
  })
  .indexes([
    {
      name: "IDX_ica_variant_region_assignment_config_rank",
      on: ["variant_print_config_id", "rank"],
      unique: false,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_variant_region_assignment_color_swatch",
      on: ["color_swatch_id"],
      unique: false,
      where: "deleted_at IS NULL",
    },
  ])

export default IcaVariantRegionAssignment
