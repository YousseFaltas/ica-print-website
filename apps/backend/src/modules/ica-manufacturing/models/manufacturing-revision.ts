import { model } from "@medusajs/framework/utils"

const IcaManufacturingRevision = model
  .define("ica_manufacturing_revision", {
    id: model.id({ prefix: "icamr" }).primaryKey(),
    product_id: model.text(),
    variant_id: model.text().nullable(),
    design_version: model.text(),
    revision_number: model.number(),
    stl_object_key: model.text(),
    stl_file_name: model.text(),
    stl_size_bytes: model.number(),
    print_duration_minutes: model.number().nullable(),
    filaments: model.json(),
    total_production_cost_egp: model.float(),
    notes: model.text().nullable(),
    is_current: model.boolean().default(true),
  })
  .indexes([
    {
      name: "IDX_ica_manufacturing_revision_product_id",
      on: ["product_id"],
      unique: false,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_manufacturing_revision_variant_id",
      on: ["variant_id"],
      unique: false,
      where: "deleted_at IS NULL",
    },
  ])

export default IcaManufacturingRevision
