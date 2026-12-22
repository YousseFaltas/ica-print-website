export const ICA_LISTING_PAGE_SIZE = 12

export const LISTING_PARAM_KEYS = [
  "q",
  "category_id",
  "color_family",
  "multicolor",
  "availability",
  "min_price",
  "max_price",
  "order",
  "page",
] as const

export type ListingSearchParams = Record<string, string | string[] | undefined>

export type ListingState = {
  q?: string
  category_id: string[]
  color_family: string[]
  multicolor: boolean
  availability?: "ready_to_ship" | "made_to_order"
  min_price?: string
  max_price?: string
  order: "newest" | "price_asc" | "price_desc"
  page: number
}

const listValue = (value: string | string[] | undefined): string[] => {
  if (!value) return []
  const values = Array.isArray(value) ? value : [value]
  return Array.from(
    new Set(
      values
        .flatMap((item) => item.split(","))
        .map((item) => item.trim())
        .filter(Boolean)
    )
  )
}

const singleValue = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() || undefined

const numericValue = (value: string | string[] | undefined) => {
  const raw = singleValue(value)
  if (raw === undefined || !Number.isFinite(Number(raw)) || Number(raw) < 0) {
    return undefined
  }
  return raw
}

export function parseListingState(
  searchParams: ListingSearchParams
): ListingState {
  const availability = singleValue(searchParams.availability)
  const order = singleValue(searchParams.order ?? searchParams.sortBy)
  const page = Number.parseInt(singleValue(searchParams.page) ?? "1", 10)

  return {
    q: singleValue(searchParams.q)?.slice(0, 200),
    category_id: listValue(searchParams.category_id),
    color_family: listValue(searchParams.color_family),
    multicolor: singleValue(searchParams.multicolor) === "true",
    availability:
      availability === "ready_to_ship" || availability === "made_to_order"
        ? availability
        : undefined,
    min_price: numericValue(searchParams.min_price),
    max_price: numericValue(searchParams.max_price),
    order:
      order === "price_asc" || order === "price_desc" ? order : "newest",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

export function listingStateToParams(
  state: ListingState,
  overrides: Partial<ListingState> = {}
): URLSearchParams {
  const next = { ...state, ...overrides }
  const params = new URLSearchParams()

  if (next.q) params.set("q", next.q)
  for (const id of next.category_id) params.append("category_id", id)
  for (const family of next.color_family) params.append("color_family", family)
  if (next.multicolor) params.set("multicolor", "true")
  if (next.availability) params.set("availability", next.availability)
  if (next.min_price !== undefined) params.set("min_price", next.min_price)
  if (next.max_price !== undefined) params.set("max_price", next.max_price)
  if (next.order !== "newest") params.set("order", next.order)
  if (next.page > 1) params.set("page", String(next.page))

  return params
}

export function listingHref(
  pathname: string,
  state: ListingState,
  overrides: Partial<ListingState> = {}
) {
  const query = listingStateToParams(state, overrides).toString()
  return query ? `${pathname}?${query}` : pathname
}

export function hasActiveFilters(state: ListingState, fixedCategory = false) {
  return Boolean(
    state.q ||
      (!fixedCategory && state.category_id.length) ||
      state.color_family.length ||
      state.multicolor ||
      state.availability ||
      state.min_price !== undefined ||
      state.max_price !== undefined
  )
}
