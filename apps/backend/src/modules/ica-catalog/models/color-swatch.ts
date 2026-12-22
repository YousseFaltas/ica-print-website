import { model } from "@medusajs/framework/utils"
import IcaVariantRegionAssignment from "./variant-region-assignment"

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

const IcaColorSwatch = model
  .define("ica_color_swatch", {
    id: model.id({ prefix: "icacol" }).primaryKey(),
    slug: model.text(),
    name: model.text(),
    name_ar: model.text().nullable(),
    family: model.enum([...ICA_COLOR_FAMILIES]),
    hex: model.text().nullable(),
    swatch_image_url: model.text().nullable(),
    fallback_hex: model.text().nullable(),
    finish: model.text().nullable(),
    finish_ar: model.text().nullable(),
    is_archived: model.boolean().default(false),
    region_assignments: model.hasMany(() => IcaVariantRegionAssignment, {
      mappedBy: "color_swatch",
    }),
  })
  .indexes([
    {
      name: "IDX_ica_color_swatch_slug_unique",
      on: ["slug"],
      unique: true,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_color_swatch_family",
      on: ["family"],
      unique: false,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_ica_color_swatch_is_archived",
      on: ["is_archived"],
      unique: false,
      where: "deleted_at IS NULL",
    },
  ])

export default IcaColorSwatch
