import {
  ICA_COLOR_FAMILIES,
  IcaColorFamily,
} from "../modules/ica-catalog/models/color-swatch"
import { IcaFulfillmentMode } from "../modules/ica-catalog/models/product-print-spec"
import {
  PublicColorSwatchDTO,
  ResolvedAvailability,
} from "./ica-catalog-rules"

export const ICA_LISTING_ORDERS = ["newest", "price_asc", "price_desc"] as const
export type IcaListingOrder = (typeof ICA_LISTING_ORDERS)[number]

export const ICA_LISTING_AVAILABILITY = [
  "ready_to_ship",
  "made_to_order",
] as const

export type ListingCombination = {
  variant_id: string
  combination_name: string
  combination_name_ar: string | null
  is_multicolor: boolean
  swatch_colors: PublicColorSwatchDTO[]
  color_ids: string[]
  price: number | null
  availability: ResolvedAvailability
}

export type ListingCategory = {
  id: string
  name: string
  handle: string
  parent_category_id: string | null
}

export type ListingProduct = {
  id: string
  title: string
  handle: string | null
  description: string | null
  thumbnail: string | null
  created_at: string
  categories: ListingCategory[]
  collection_id: string | null
  combinations: ListingCombination[]
}

export type ListingFilters = {
  category_ids?: string[]
  collection_ids?: string[]
  q?: string
  color_families?: IcaColorFamily[]
  multicolor?: boolean
  availability?: IcaFulfillmentMode
  min_price?: number
  max_price?: number
  order?: IcaListingOrder
  limit?: number
  offset?: number
  exclude_product_id?: string
}

export type ListingProductResult = Omit<
  ListingProduct,
  "description" | "collection_id" | "combinations"
> & {
  price: {
    currency_code: "egp"
    min_price: number | null
    max_price: number | null
    show_from: boolean
  }
  availability: {
    purchasable: boolean
    status: "available" | "sold_out" | "unavailable"
    modes: IcaFulfillmentMode[]
    purchasable_count: number
    quick_add_variant_id: string | null
  }
  combinations: Array<Omit<ListingCombination, "color_ids">>
}

const isPurchasable = (combination: ListingCombination) =>
  combination.availability.purchasable && combination.price !== null

export function hasVariantConditions(filters: ListingFilters): boolean {
  return Boolean(
    filters.color_families?.length ||
      filters.multicolor !== undefined ||
      filters.availability ||
      filters.min_price !== undefined ||
      filters.max_price !== undefined
  )
}

export function combinationMatchesVariantFilters(
  combination: ListingCombination,
  filters: ListingFilters
): boolean {
  if (!isPurchasable(combination)) {
    return false
  }

  const families = new Set(
    combination.swatch_colors.map((color) => color.family)
  )
  for (const family of filters.color_families ?? []) {
    if (!families.has(family)) {
      return false
    }
  }

  const distinctColors = new Set(combination.color_ids).size
  if (filters.multicolor === true && distinctColors < 2) {
    return false
  }
  if (filters.multicolor === false && distinctColors >= 2) {
    return false
  }

  if (filters.availability && combination.availability.mode !== filters.availability) {
    return false
  }

  if (
    filters.min_price !== undefined &&
    (combination.price as number) < filters.min_price
  ) {
    return false
  }
  if (
    filters.max_price !== undefined &&
    (combination.price as number) > filters.max_price
  ) {
    return false
  }

  return true
}

function matchesProductFilters(
  product: ListingProduct,
  filters: ListingFilters,
  categoryIds: Set<string> | null
): boolean {
  if (filters.exclude_product_id && product.id === filters.exclude_product_id) {
    return false
  }

  if (
    categoryIds &&
    !product.categories.some((category) => categoryIds.has(category.id))
  ) {
    return false
  }

  if (
    filters.collection_ids?.length &&
    (!product.collection_id ||
      !filters.collection_ids.includes(product.collection_id))
  ) {
    return false
  }

  const q = filters.q?.trim().toLowerCase()
  if (q) {
    const haystack = `${product.title} ${product.description ?? ""}`.toLowerCase()
    if (!haystack.includes(q)) {
      return false
    }
  }

  return true
}

export function expandCategoryIds(
  selected: string[],
  categories: ListingCategory[]
): Set<string> {
  const result = new Set(selected)
  let changed = true
  while (changed) {
    changed = false
    for (const category of categories) {
      if (
        category.parent_category_id &&
        result.has(category.parent_category_id) &&
        !result.has(category.id)
      ) {
        result.add(category.id)
        changed = true
      }
    }
  }
  return result
}

function productMatches(
  product: ListingProduct,
  filters: ListingFilters,
  categoryIds: Set<string> | null
): boolean {
  if (!matchesProductFilters(product, filters, categoryIds)) {
    return false
  }

  if (!hasVariantConditions(filters)) {
    return true
  }

  return product.combinations.some((combination) =>
    combinationMatchesVariantFilters(combination, filters)
  )
}

export function summarizeProduct(product: ListingProduct): ListingProductResult {
  const purchasable = product.combinations.filter(isPurchasable)
  const purchasablePrices = purchasable.map((combination) => combination.price as number)
  const allPrices = product.combinations
    .map((combination) => combination.price)
    .filter((price): price is number => price !== null)
  const prices = purchasablePrices.length ? purchasablePrices : allPrices

  const minPrice = prices.length ? Math.min(...prices) : null
  const maxPrice = prices.length ? Math.max(...prices) : null

  let status: ListingProductResult["availability"]["status"] = "available"
  if (!purchasable.length) {
    const allOutOfStock =
      product.combinations.length > 0 &&
      product.combinations.every(
        (combination) => combination.availability.reason === "out_of_stock"
      )
    status = allOutOfStock ? "sold_out" : "unavailable"
  }

  const { description: _description, collection_id: _collectionId, ...rest } = product

  return {
    ...rest,
    combinations: product.combinations.map(
      ({ color_ids: _colorIds, ...combination }) => combination
    ),
    price: {
      currency_code: "egp",
      min_price: minPrice,
      max_price: maxPrice,
      show_from:
        purchasablePrices.length > 0 &&
        Math.min(...purchasablePrices) !== Math.max(...purchasablePrices),
    },
    availability: {
      purchasable: purchasable.length > 0,
      status,
      modes: Array.from(
        new Set(purchasable.map((combination) => combination.availability.mode))
      ),
      purchasable_count: purchasable.length,
      quick_add_variant_id:
        purchasable.length === 1 ? purchasable[0].variant_id : null,
    },
  }
}

function sortPrice(product: ListingProductResult): number | null {
  return product.price.min_price
}

export function sortListingProducts(
  products: ListingProductResult[],
  order: IcaListingOrder
): ListingProductResult[] {
  return [...products].sort((a, b) => {
    if (order === "price_asc" || order === "price_desc") {
      const priceA = sortPrice(a)
      const priceB = sortPrice(b)
      if (priceA === null && priceB !== null) return 1
      if (priceB === null && priceA !== null) return -1
      if (priceA !== null && priceB !== null && priceA !== priceB) {
        return order === "price_asc" ? priceA - priceB : priceB - priceA
      }
    } else {
      const timeA = Date.parse(a.created_at)
      const timeB = Date.parse(b.created_at)
      if (timeA !== timeB) {
        return timeB - timeA
      }
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
}

type FacetCount = { value: string; count: number }

export function buildListingFacets(
  products: ListingProduct[],
  filters: ListingFilters,
  allCategories: ListingCategory[],
  categoryIdsFor: (filters: ListingFilters) => Set<string> | null
) {
  const without = (keys: Array<keyof ListingFilters>): ListingFilters => {
    const next = { ...filters }
    for (const key of keys) {
      delete next[key]
    }
    return next
  }

  const matching = (next: ListingFilters) =>
    products.filter((product) =>
      productMatches(product, next, categoryIdsFor(next))
    )

  const categoryBase = matching(without(["category_ids"]))
  const categories = allCategories
    .map((category) => {
      const ids = expandCategoryIds([category.id], allCategories)
      return {
        id: category.id,
        name: category.name,
        handle: category.handle,
        parent_category_id: category.parent_category_id,
        count: categoryBase.filter((product) =>
          product.categories.some((item) => ids.has(item.id))
        ).length,
      }
    })
    .filter(
      (category) =>
        category.count > 0 || (filters.category_ids ?? []).includes(category.id)
    )

  const familyBase = matching(without(["color_families"]))
  const colorFamilies: FacetCount[] = ICA_COLOR_FAMILIES.map((family) => ({
    value: family,
    count: familyBase.filter((product) =>
      product.combinations.some((combination) =>
        combinationMatchesVariantFilters(combination, {
          ...without(["color_families"]),
          color_families: [family],
        })
      )
    ).length,
  })).filter(
    (facet) =>
      facet.count > 0 || (filters.color_families ?? []).includes(facet.value as IcaColorFamily)
  )

  const availabilityBase = matching(without(["availability"]))
  const availability: FacetCount[] = ICA_LISTING_AVAILABILITY.map((mode) => ({
    value: mode,
    count: availabilityBase.filter((product) =>
      product.combinations.some((combination) =>
        combinationMatchesVariantFilters(combination, {
          ...without(["availability"]),
          availability: mode,
        })
      )
    ).length,
  }))

  const multicolorBase = matching(without(["multicolor"]))
  const multicolorCount = multicolorBase.filter((product) =>
    product.combinations.some((combination) =>
      combinationMatchesVariantFilters(combination, {
        ...without(["multicolor"]),
        multicolor: true,
      })
    )
  ).length

  const priceBase = matching(without(["min_price", "max_price"]))
  const prices = priceBase.flatMap((product) =>
    product.combinations
      .filter((combination) =>
        combinationMatchesVariantFilters(
          combination,
          without(["min_price", "max_price"])
        )
      )
      .map((combination) => combination.price as number)
  )

  return {
    categories,
    color_families: colorFamilies,
    availability,
    multicolor: { count: multicolorCount },
    price: {
      currency_code: "egp" as const,
      min: prices.length ? Math.min(...prices) : null,
      max: prices.length ? Math.max(...prices) : null,
    },
  }
}

export function listCatalogProducts(
  products: ListingProduct[],
  filters: ListingFilters,
  allCategories: ListingCategory[]
) {
  const categoryIdsFor = (next: ListingFilters) =>
    next.category_ids?.length
      ? expandCategoryIds(next.category_ids, allCategories)
      : null

  const matched = products
    .filter((product) => productMatches(product, filters, categoryIdsFor(filters)))
    .map(summarizeProduct)

  const sorted = sortListingProducts(matched, filters.order ?? "newest")
  const limit = filters.limit ?? 12
  const offset = filters.offset ?? 0

  return {
    products: sorted.slice(offset, offset + limit),
    count: sorted.length,
    limit,
    offset,
    facets: buildListingFacets(products, filters, allCategories, categoryIdsFor),
  }
}
