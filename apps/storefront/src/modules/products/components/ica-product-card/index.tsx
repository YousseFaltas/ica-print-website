import type { IcaListingCombination, IcaListingProduct } from "@lib/data/ica-catalog"
import { getLocale } from "@lib/data/locale-actions"
import {
  formatEgp,
  getDictionary,
  localizedText,
  Locale,
} from "@lib/i18n/dictionaries"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text } from "@modules/common/components/ui"
import Thumbnail from "@modules/products/components/thumbnail"
import { IcaSwatch } from "@modules/products/components/ica-swatch"

function combinationStatus(
  combination: IcaListingCombination,
  labels: { paused: string; outOfStock: string; unavailable: string }
) {
  if (combination.availability.purchasable) {
    return null
  }
  if (combination.availability.reason === "paused") {
    return labels.paused
  }
  if (combination.availability.reason === "out_of_stock") {
    return labels.outOfStock
  }
  return labels.unavailable
}

function productHref(product: IcaListingProduct, variantId?: string) {
  const base = `/products/${product.handle}`
  return variantId ? `${base}?v_id=${encodeURIComponent(variantId)}` : base
}

export default async function IcaProductCard({
  product,
  countryCode = "eg",
  isFeatured,
}: {
  product: IcaListingProduct
  countryCode?: string
  isFeatured?: boolean
}) {
  const locale = (await getLocale()) as Locale
  const dictionary = getDictionary(locale)
  const catalog = dictionary.catalog
  const productLabels = dictionary.product

  const href = productHref(product)
  const price = product.price.min_price
  const unavailableLabel =
    product.availability.status === "sold_out"
      ? catalog.soldOut
      : product.availability.status === "unavailable"
        ? catalog.unavailable
        : null

  const quickAddVariantId = product.availability.quick_add_variant_id
  const hasSeveralPurchasable = product.availability.purchasable_count > 1

  return (
    <div
      className="group flex h-full flex-col"
      data-testid="product-wrapper"
      data-product-id={product.id}
    >
      <LocalizedClientLink href={href} className="block">
        <Thumbnail
          thumbnail={product.thumbnail}
          alt={product.title}
          size="full"
          isFeatured={isFeatured}
        />
      </LocalizedClientLink>

      <div className="mt-4 flex items-start justify-between gap-x-3 txt-compact-medium">
        <LocalizedClientLink href={href}>
          <Text className="text-ui-fg-subtle" data-testid="product-title">
            {product.title}
          </Text>
        </LocalizedClientLink>
        <div className="flex shrink-0 flex-col items-end text-end">
          {price !== null && (
            <Text className="text-ui-fg-muted" data-testid="price">
              {product.price.show_from ? `${catalog.from} ` : ""}
              {formatEgp(price, locale)}
            </Text>
          )}
          {unavailableLabel && (
            <Text
              className="text-small-regular text-ui-fg-subtle"
              data-testid="product-availability"
            >
              {unavailableLabel}
            </Text>
          )}
        </div>
      </div>

      {product.combinations.length > 0 && (
        <ul
          className="mt-3 flex flex-wrap items-center gap-2"
          aria-label={catalog.combinations}
          data-testid="product-card-swatches"
        >
          {product.combinations.map((combination) => {
            const unavailable = !combination.availability.purchasable
            const name = localizedText(
              locale,
              combination.combination_name,
              combination.combination_name_ar
            )
            const status = combinationStatus(combination, productLabels)
            const label = status ? `${name}, ${status}` : name

            return (
              <li key={combination.variant_id}>
                <LocalizedClientLink
                  href={productHref(product, combination.variant_id)}
                  className={`flex size-11 items-center justify-center rounded-full outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ui-fg-interactive ${
                    unavailable ? "opacity-50" : ""
                  }`}
                  aria-label={label}
                  title={label}
                  data-testid="product-card-swatch"
                  data-variant-id={combination.variant_id}
                  data-unavailable={unavailable ? "true" : "false"}
                >
                  <IcaSwatch
                    colors={combination.swatch_colors}
                    unavailable={unavailable}
                  />
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-auto pt-3 text-small-regular text-ui-fg-subtle">
        {product.availability.modes.length > 0 && (
          <p data-testid="product-card-availability">
            {product.availability.modes
              .map((mode) =>
                mode === "ready_to_ship"
                  ? catalog.readyToShip
                  : catalog.madeToOrder
              )
              .join(" · ")}
          </p>
        )}

        {quickAddVariantId && product.handle && (
          <form
            action={`/${countryCode}/cart/add`}
            method="post"
            className="mt-2"
          >
            <input type="hidden" name="product_id" value={product.id} />
            <input
              type="hidden"
              name="variant_id"
              value={quickAddVariantId}
            />
            <input type="hidden" name="quantity" value="1" />
            <button
              type="submit"
              name="add-to-cart"
              className="min-h-11 w-full rounded-rounded border border-ui-border-base px-3 py-2 text-ui-fg-base hover:bg-ui-bg-subtle"
              data-testid="quick-add-button"
            >
              {catalog.addToCart}
            </button>
          </form>
        )}

        {hasSeveralPurchasable && product.handle && (
          <LocalizedClientLink
            href={href}
            className="mt-2 flex min-h-11 w-full items-center justify-center rounded-rounded border border-ui-border-base px-3 py-2 text-ui-fg-base hover:bg-ui-bg-subtle"
            data-testid="choose-combination-link"
          >
            {catalog.chooseCombination}
          </LocalizedClientLink>
        )}
      </div>
    </div>
  )
}
