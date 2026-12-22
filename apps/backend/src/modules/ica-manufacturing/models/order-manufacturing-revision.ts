import { model } from "@medusajs/framework/utils"

export const ICA_REVISION_SOURCES = ["variant_override", "product_default"] as const

const IcaOrderManufacturingRevision = model
  .define("ica_order_manufacturing_revision", {
    id: model.id({ prefix: "icaomr" }).primaryKey(),
    order_id: model.text(),
    order_line_item_id: model.text(),
    variant_id: model.text(),
    revision_id: model.text(),
    source: model.enum([...ICA_REVISION_SOURCES]),
  })
  .indexes([
    {
      name: "IDX_ica_order_manufacturing_revision_order_id",
      on: ["order_id"],
      unique: false,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_order_manufacturing_revision_line_unique",
      on: ["order_line_item_id"],
      unique: true,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_order_manufacturing_revision_revision_id",
      on: ["revision_id"],
      unique: false,
      where: "deleted_at IS NULL",
    },
  ])

export default IcaOrderManufacturingRevision
