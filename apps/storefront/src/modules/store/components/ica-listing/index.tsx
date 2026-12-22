import { listIcaCatalogProducts } from "@lib/data/ica-catalog"
import { getLocale } from "@lib/data/locale-actions"
import { getDictionary, Locale } from "@lib/i18n/dictionaries"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import IcaProductCard from "@modules/products/components/ica-product-card"
import IcaListingFilters from "./filters"
import {
  hasActiveFilters,
  ICA_LISTING_PAGE_SIZE,
  listingHref,
  ListingState,
} from "./query"

export default async function IcaListing({
  state,
  countryCode,
  pathname,
  title,
  fixedCategoryId,
  collectionId,
  header,
  showSearch = false,
}: {
  state: ListingState
  countryCode: string
  pathname: string
  title: string
  fixedCategoryId?: string
  collectionId?: string
  header?: React.ReactNode
  showSearch?: boolean
}) {
  const locale = (await getLocale()) as Locale
  const catalog = getDictionary(locale).catalog

  const effectiveState: ListingState = fixedCategoryId
    ? { ...state, category_id: [fixedCategoryId] }
    : state

  const listing = await listIcaCatalogProducts({
    q: effectiveState.q,
    category_id: effectiveState.category_id,
    collection_id: collectionId,
    color_family: effectiveState.color_family,
    multicolor: effectiveState.multicolor ? "true" : undefined,
    availability: effectiveState.availability,
    min_price: effectiveState.min_price,
    max_price: effectiveState.max_price,
    order: effectiveState.order,
    limit: ICA_LISTING_PAGE_SIZE,
    offset: (effectiveState.page - 1) * ICA_LISTING_PAGE_SIZE,
  })

  const totalPages = Math.max(1, Math.ceil(listing.count / ICA_LISTING_PAGE_SIZE))
  const filtered = hasActiveFilters(effectiveState, Boolean(fixedCategoryId))
  const formAction = `/${countryCode}${pathname}`

  const linkState: ListingState = fixedCategoryId
    ? { ...effectiveState, category_id: [] }
    : effectiveState

  const filters = (idPrefix: string) => (
    <IcaListingFilters
      state={effectiveState}
      facets={listing.facets}
      action={formAction}
      fixedCategoryId={fixedCategoryId}
      idPrefix={idPrefix}
    />
  )

  return (
    <div className="py-6 content-container" data-testid="category-container">
      <div className="mb-8">
        {header ?? (
          <h1 className="text-2xl-semi" data-testid="store-page-title">
            {title}
          </h1>
        )}
      </div>

      <div className="flex flex-col gap-8 small:flex-row small:items-start">
        <aside className="hidden w-64 shrink-0 small:block">
          <h2 className="txt-compact-medium-plus mb-4">{catalog.filters}</h2>
          {filters("desktop")}
        </aside>

        <div className="w-full min-w-0">
          <details className="mb-6 rounded-rounded border border-ui-border-base small:hidden">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 txt-compact-medium-plus">
              {catalog.filters}
            </summary>
            <div className="border-t border-ui-border-base p-4">
              {filters("mobile")}
            </div>
          </details>

          {showSearch && (
            <form
              role="search"
              method="get"
              action={formAction}
              className="mb-6 flex gap-2"
            >
              {effectiveState.order !== "newest" && (
                <input type="hidden" name="order" value={effectiveState.order} />
              )}
              {effectiveState.category_id
                .filter((id) => id !== fixedCategoryId)
                .map((id) => (
                  <input key={id} type="hidden" name="category_id" value={id} />
                ))}
              {effectiveState.color_family.map((family) => (
                <input
                  key={family}
                  type="hidden"
                  name="color_family"
                  value={family}
                />
              ))}
              {effectiveState.multicolor && (
                <input type="hidden" name="multicolor" value="true" />
              )}
              {effectiveState.availability && (
                <input
                  type="hidden"
                  name="availability"
                  value={effectiveState.availability}
                />
              )}
              {effectiveState.min_price !== undefined && (
                <input
                  type="hidden"
                  name="min_price"
                  value={effectiveState.min_price}
                />
              )}
              {effectiveState.max_price !== undefined && (
                <input
                  type="hidden"
                  name="max_price"
                  value={effectiveState.max_price}
                />
              )}
              <label htmlFor="listing-search" className="sr-only">
                {catalog.searchProducts}
              </label>
              <input
                id="listing-search"
                type="search"
                name="q"
                defaultValue={effectiveState.q ?? ""}
                placeholder={catalog.searchProducts}
                className="min-h-11 min-w-0 flex-1 rounded-rounded border border-ui-border-base bg-ui-bg-base px-3 txt-compact-medium"
                data-testid="store-search-input"
              />
              <button
                type="submit"
                className="min-h-11 rounded-rounded bg-ui-button-inverted px-4 text-small-regular text-ui-fg-on-inverted"
              >
                {catalog.search}
              </button>
            </form>
          )}

          <p
            className="mb-6 text-small-regular text-ui-fg-subtle"
            data-testid="products-count"
          >
            {listing.count}{" "}
            {listing.count === 1 ? catalog.productFound : catalog.productsFound}
          </p>

          {listing.products.length === 0 ? (
            <p
              className="py-16 text-center text-ui-fg-subtle"
              data-testid="no-products"
            >
              {filtered ? catalog.noMatches : catalog.noProducts}
            </p>
          ) : (
            <ul
              className="grid w-full grid-cols-2 gap-x-6 gap-y-8 small:grid-cols-3"
              data-testid="products-list"
            >
              {listing.products.map((product) => (
                <li key={product.id} className="flex">
                  <div className="w-full">
                    <IcaProductCard
                      product={product}
                      countryCode={countryCode}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {totalPages > 1 && (
            <nav
              className="mt-12 flex items-center justify-center gap-x-4"
              aria-label={catalog.page}
              data-testid="product-pagination"
            >
              {effectiveState.page > 1 ? (
                <LocalizedClientLink
                  href={listingHref(pathname, linkState, {
                    page: effectiveState.page - 1,
                  })}
                  className="flex min-h-11 items-center rounded-rounded border border-ui-border-base px-4 text-small-regular"
                  rel="prev"
                >
                  {catalog.previousPage}
                </LocalizedClientLink>
              ) : (
                <span className="flex min-h-11 items-center px-4 text-small-regular text-ui-fg-disabled">
                  {catalog.previousPage}
                </span>
              )}
              <span className="text-small-regular">
                {catalog.page} {effectiveState.page} / {totalPages}
              </span>
              {effectiveState.page < totalPages ? (
                <LocalizedClientLink
                  href={listingHref(pathname, linkState, {
                    page: effectiveState.page + 1,
                  })}
                  className="flex min-h-11 items-center rounded-rounded border border-ui-border-base px-4 text-small-regular"
                  rel="next"
                >
                  {catalog.nextPage}
                </LocalizedClientLink>
              ) : (
                <span className="flex min-h-11 items-center px-4 text-small-regular text-ui-fg-disabled">
                  {catalog.nextPage}
                </span>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  )
}
