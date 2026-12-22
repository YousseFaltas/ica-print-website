import type { IcaListingFacets } from "@lib/data/ica-catalog"
import { getLocale } from "@lib/data/locale-actions"
import { getDictionary } from "@lib/i18n/dictionaries"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import {
  hasActiveFilters,
  listingHref,
  ListingState,
} from "./query"

function HiddenState({
  state,
  omit,
}: {
  state: ListingState
  omit: string[]
}) {
  const entries: Array<[string, string]> = []
  if (state.q && !omit.includes("q")) entries.push(["q", state.q])
  if (!omit.includes("category_id")) {
    state.category_id.forEach((id) => entries.push(["category_id", id]))
  }
  if (!omit.includes("color_family")) {
    state.color_family.forEach((family) =>
      entries.push(["color_family", family])
    )
  }
  if (state.multicolor && !omit.includes("multicolor")) {
    entries.push(["multicolor", "true"])
  }
  if (state.availability && !omit.includes("availability")) {
    entries.push(["availability", state.availability])
  }
  if (state.min_price !== undefined && !omit.includes("min_price")) {
    entries.push(["min_price", state.min_price])
  }
  if (state.max_price !== undefined && !omit.includes("max_price")) {
    entries.push(["max_price", state.max_price])
  }
  if (state.order !== "newest" && !omit.includes("order")) {
    entries.push(["order", state.order])
  }

  return (
    <>
      {entries.map(([name, value], index) => (
        <input key={`${name}-${value}-${index}`} type="hidden" name={name} value={value} />
      ))}
    </>
  )
}

const optionClass =
  "flex min-h-11 cursor-pointer items-center gap-x-3 text-small-regular text-ui-fg-base"

export default async function IcaListingFilters({
  state,
  facets,
  action,
  fixedCategoryId,
  idPrefix,
}: {
  state: ListingState
  facets: IcaListingFacets
  action: string
  fixedCategoryId?: string
  idPrefix: string
}) {
  const dictionary = getDictionary(await getLocale())
  const catalog = dictionary.catalog
  const families = catalog.families as Record<string, string>

  const availabilityCounts = new Map(
    facets.availability.map((item) => [item.value, item.count])
  )

  const clearHref = listingHref(action, {
    ...state,
    q: undefined,
    category_id: fixedCategoryId ? state.category_id : [],
    color_family: [],
    multicolor: false,
    availability: undefined,
    min_price: undefined,
    max_price: undefined,
    page: 1,
  })

  return (
    <div className="flex flex-col gap-y-8" data-testid="ica-listing-filters">
      <form method="get" action={action} className="flex flex-col gap-y-3">
        <HiddenState state={state} omit={["order", "page"]} />
        <label htmlFor={`${idPrefix}-order`} className="txt-compact-small-plus">
          {catalog.sortBy}
        </label>
        <select
          id={`${idPrefix}-order`}
          name="order"
          defaultValue={state.order}
          className="min-h-11 rounded-rounded border border-ui-border-base bg-ui-bg-base px-3 text-small-regular"
          data-testid="sort-select"
        >
          <option value="newest">{catalog.newest}</option>
          <option value="price_asc">{catalog.priceLowToHigh}</option>
          <option value="price_desc">{catalog.priceHighToLow}</option>
        </select>
        <button
          type="submit"
          className="min-h-11 rounded-rounded border border-ui-border-base px-3 text-small-regular hover:bg-ui-bg-subtle"
        >
          {catalog.applyFilters}
        </button>
      </form>

      <form method="get" action={action} className="flex flex-col gap-y-8">
        <HiddenState
          state={state}
          omit={[
            "category_id",
            "color_family",
            "multicolor",
            "availability",
            "min_price",
            "max_price",
            "page",
          ]}
        />

        {!fixedCategoryId && facets.categories.length > 0 && (
          <fieldset className="flex flex-col gap-y-1">
            <legend className="txt-compact-small-plus mb-2">
              {catalog.category}
            </legend>
            {facets.categories.map((category) => (
              <label key={category.id} className={optionClass}>
                <input
                  type="checkbox"
                  name="category_id"
                  value={category.id}
                  defaultChecked={state.category_id.includes(category.id)}
                  className="size-4 accent-current"
                />
                <span>
                  {category.name} ({category.count})
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {fixedCategoryId && (
          <input type="hidden" name="category_id" value={fixedCategoryId} />
        )}

        {facets.color_families.length > 0 && (
          <fieldset className="flex flex-col gap-y-1">
            <legend className="txt-compact-small-plus mb-2">
              {catalog.colorFamily}
            </legend>
            {facets.color_families.map((family) => (
              <label key={family.value} className={optionClass}>
                <input
                  type="checkbox"
                  name="color_family"
                  value={family.value}
                  defaultChecked={state.color_family.includes(family.value)}
                  className="size-4 accent-current"
                  data-testid={`filter-color-${family.value}`}
                />
                <span>
                  {families[family.value] ?? family.value} ({family.count})
                </span>
              </label>
            ))}
          </fieldset>
        )}

        <fieldset className="flex flex-col gap-y-1">
          <legend className="txt-compact-small-plus mb-2">
            {catalog.multicolor}
          </legend>
          <label className={optionClass}>
            <input
              type="checkbox"
              name="multicolor"
              value="true"
              defaultChecked={state.multicolor}
              className="size-4 accent-current"
              data-testid="filter-multicolor"
            />
            <span>
              {catalog.multicolorOnly} ({facets.multicolor.count})
            </span>
          </label>
        </fieldset>

        <fieldset className="flex flex-col gap-y-1">
          <legend className="txt-compact-small-plus mb-2">
            {catalog.availability}
          </legend>
          <label className={optionClass}>
            <input
              type="radio"
              name="availability"
              value=""
              defaultChecked={!state.availability}
              className="size-4 accent-current"
            />
            <span>{catalog.allAvailability}</span>
          </label>
          {(
            [
              ["ready_to_ship", catalog.readyToShip],
              ["made_to_order", catalog.madeToOrder],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className={optionClass}>
              <input
                type="radio"
                name="availability"
                value={value}
                defaultChecked={state.availability === value}
                className="size-4 accent-current"
                data-testid={`filter-availability-${value}`}
              />
              <span>
                {label} ({availabilityCounts.get(value) ?? 0})
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset className="flex flex-col gap-y-3">
          <legend className="txt-compact-small-plus mb-2">{catalog.price}</legend>
          <div className="flex items-end gap-x-3">
            <label className="flex min-w-0 flex-1 flex-col gap-y-1 text-small-regular">
              <span className="text-ui-fg-subtle">{catalog.minPrice}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="1"
                name="min_price"
                defaultValue={state.min_price ?? ""}
                placeholder={
                  facets.price.min !== null ? String(facets.price.min) : undefined
                }
                className="min-h-11 w-full rounded-rounded border border-ui-border-base bg-ui-bg-base px-3"
                data-testid="filter-min-price"
              />
            </label>
            <label className="flex min-w-0 flex-1 flex-col gap-y-1 text-small-regular">
              <span className="text-ui-fg-subtle">{catalog.maxPrice}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="1"
                name="max_price"
                defaultValue={state.max_price ?? ""}
                placeholder={
                  facets.price.max !== null ? String(facets.price.max) : undefined
                }
                className="min-h-11 w-full rounded-rounded border border-ui-border-base bg-ui-bg-base px-3"
                data-testid="filter-max-price"
              />
            </label>
          </div>
          <span className="text-small-regular text-ui-fg-subtle">EGP</span>
        </fieldset>

        <div className="flex flex-col gap-y-2">
          <button
            type="submit"
            className="min-h-11 rounded-rounded bg-ui-button-inverted px-4 text-small-regular text-ui-fg-on-inverted"
            data-testid="apply-filters"
          >
            {catalog.applyFilters}
          </button>
          {hasActiveFilters(state, Boolean(fixedCategoryId)) && (
            <LocalizedClientLink
              href={clearHref}
              className="flex min-h-11 items-center justify-center rounded-rounded border border-ui-border-base px-4 text-small-regular"
              data-testid="clear-filters"
            >
              {catalog.clearFilters}
            </LocalizedClientLink>
          )}
        </div>
      </form>
    </div>
  )
}
