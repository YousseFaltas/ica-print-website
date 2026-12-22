import "server-only"

import { sdk } from "@lib/config"
import {
  getCacheOptions,
  ICA_CATEGORIES_CACHE_TAG,
  ICA_PRODUCTS_CACHE_TAG,
} from "./cookies"

export type IcaColor = {
  id: string
  slug: string
  name: string
  name_ar: string | null
  family: string
  hex: string | null
  swatch_image_url: string | null
  fallback_hex: string | null
  finish: string | null
  finish_ar: string | null
  is_archived: boolean
}

export type IcaRegionAssignment = {
  id: string
  region_name: string
  region_name_ar: string | null
  rank: number
  color: IcaColor
}

export type IcaAvailability = {
  mode: "ready_to_ship" | "made_to_order"
  is_paused: boolean
  purchasable: boolean
  reason: "inactive_product" | "paused" | "out_of_stock" | null
  available_stock: number | null
  max_quantity: number | null
  prep_min_days: number | null
  prep_max_days: number | null
}

export type IcaVariant = {
  variant_id: string
  combination_name: string
  combination_name_ar: string | null
  is_multicolor: boolean
  swatch_colors: IcaColor[]
  regions: IcaRegionAssignment[]
  availability: IcaAvailability
}

export type IcaPrintSpec = {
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
  default_fulfillment_mode: "ready_to_ship" | "made_to_order"
  is_active: boolean
  default_prep_min_days: number | null
  default_prep_max_days: number | null
}

export type IcaProductImage = {
  id: string
  url: string
  variant_ids: string[]
}

export type IcaProductDetails = {
  product_id: string
  handle: string | null
  images: IcaProductImage[]
  print_spec: IcaPrintSpec
  variants: IcaVariant[]
}

export async function getIcaProductDetails(
  idOrHandle: string
): Promise<IcaProductDetails | null> {
  const next = {
    tags: [
      ...(((await getCacheOptions("products")) as { tags?: string[] }).tags ??
        []),
      ICA_PRODUCTS_CACHE_TAG,
    ],
  }

  return sdk.client
    .fetch<IcaProductDetails>(
      `/store/ica-catalog/products/${encodeURIComponent(idOrHandle)}`,
      {
        method: "GET",
        next,
        cache: "force-cache",
      }
    )
    .catch(() => null)
}

export type IcaListingCombination = {
  variant_id: string
  combination_name: string
  combination_name_ar: string | null
  is_multicolor: boolean
  swatch_colors: IcaColor[]
  price: number | null
  availability: IcaAvailability
}

export type IcaListingCategory = {
  id: string
  name: string
  handle: string
  parent_category_id: string | null
}

export type IcaListingProduct = {
  id: string
  title: string
  handle: string | null
  thumbnail: string | null
  created_at: string
  categories: IcaListingCategory[]
  price: {
    currency_code: "egp"
    min_price: number | null
    max_price: number | null
    show_from: boolean
  }
  availability: {
    purchasable: boolean
    status: "available" | "sold_out" | "unavailable"
    modes: Array<"ready_to_ship" | "made_to_order">
    purchasable_count: number
    quick_add_variant_id: string | null
  }
  combinations: IcaListingCombination[]
}

export type IcaListingFacets = {
  categories: Array<IcaListingCategory & { count: number }>
  color_families: Array<{ value: string; count: number }>
  availability: Array<{ value: "ready_to_ship" | "made_to_order"; count: number }>
  multicolor: { count: number }
  price: { currency_code: "egp"; min: number | null; max: number | null }
}

export type IcaListingResponse = {
  products: IcaListingProduct[]
  count: number
  limit: number
  offset: number
  facets: IcaListingFacets
}

export type IcaListingQuery = Record<
  string,
  string | number | string[] | undefined
>

export const emptyIcaListing: IcaListingResponse = {
  products: [],
  count: 0,
  limit: 12,
  offset: 0,
  facets: {
    categories: [],
    color_families: [],
    availability: [],
    multicolor: { count: 0 },
    price: { currency_code: "egp", min: null, max: null },
  },
}

export async function listIcaCatalogProducts(
  query: IcaListingQuery = {}
): Promise<IcaListingResponse> {
  const cleaned = Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) =>
        value !== undefined &&
        value !== "" &&
        !(Array.isArray(value) && value.length === 0)
    )
  )

  const visitorTags =
    ((await getCacheOptions("products")) as { tags?: string[] }).tags ?? []

  return sdk.client
    .fetch<IcaListingResponse>("/store/ica-catalog/products", {
      method: "GET",
      query: cleaned,
      next: {
        tags: Array.from(
          new Set([
            ...visitorTags,
            ICA_PRODUCTS_CACHE_TAG,
            ICA_CATEGORIES_CACHE_TAG,
          ])
        ),
      },
      cache: "force-cache",
    })
    .catch(() => emptyIcaListing)
}
