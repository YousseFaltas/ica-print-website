import { z } from "@medusajs/framework/zod"
import { ICA_COLOR_FAMILIES } from "../../../../modules/ica-catalog/models/color-swatch"
import {
  ICA_LISTING_AVAILABILITY,
  ICA_LISTING_ORDERS,
} from "../../../../lib/ica-catalog-listing"

const toList = (value: unknown): string[] | undefined => {
  if (value === undefined || value === null || value === "") {
    return undefined
  }
  const values = Array.isArray(value) ? value : [value]
  const items = values
    .flatMap((item) => String(item).split(","))
    .map((item) => item.trim())
    .filter(Boolean)
  return items.length ? Array.from(new Set(items)) : undefined
}

const optionalNumber = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") {
    return undefined
  }
  return typeof value === "string" ? Number(value) : value
}, z.number().finite().nonnegative().optional())

const optionalInteger = (fallback?: number) =>
  z.preprocess((value) => {
    if (value === undefined || value === null || value === "") {
      return fallback
    }
    return typeof value === "string" ? Number(value) : value
  }, z.number().int().nonnegative().optional())

export const ListIcaCatalogProductsQuerySchema = z.object({
  category_id: z.preprocess(toList, z.array(z.string()).optional()),
  collection_id: z.preprocess(toList, z.array(z.string()).optional()),
  q: z.string().trim().max(200).optional(),
  color_family: z.preprocess(toList, z.array(z.enum(ICA_COLOR_FAMILIES)).optional()),
  multicolor: z.preprocess((value) => {
    if (value === undefined || value === null || value === "") {
      return undefined
    }
    if (value === "true" || value === true || value === "1") {
      return true
    }
    if (value === "false" || value === false || value === "0") {
      return false
    }
    return value
  }, z.boolean().optional()),
  availability: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.enum(ICA_LISTING_AVAILABILITY).optional()
  ),
  min_price: optionalNumber,
  max_price: optionalNumber,
  order: z.preprocess((value) => {
    if (value === "created_at" || value === "-created_at") {
      return "newest"
    }
    return value === "" ? undefined : value
  }, z.enum(ICA_LISTING_ORDERS).optional()),
  limit: optionalInteger(12).pipe(z.number().int().min(1).max(100).optional()),
  offset: optionalInteger(0),
  exclude_product_id: z.string().optional(),
  id: z.preprocess(toList, z.array(z.string()).optional()),
})

export type ListIcaCatalogProductsQuery = z.infer<
  typeof ListIcaCatalogProductsQuerySchema
>
