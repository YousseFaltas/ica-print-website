import { listIcaCatalogProducts } from "@lib/data/ica-catalog"
import { HttpTypes } from "@medusajs/types"
import IcaProductCard from "../ica-product-card"
import { getLocale } from "@lib/data/locale-actions"
import { getDictionary } from "@lib/i18n/dictionaries"

type RelatedProductsProps = {
  product: HttpTypes.StoreProduct
  countryCode: string
}

export default async function RelatedProducts({
  product,
  countryCode,
}: RelatedProductsProps) {
  const dictionary = getDictionary(await getLocale())

  const categoryIds = (product.categories ?? []).map((category) => category.id)

  let listing = await listIcaCatalogProducts({
    exclude_product_id: product.id,
    collection_id: product.collection_id ?? undefined,
    category_id: product.collection_id ? undefined : categoryIds,
    limit: 4,
    order: "newest",
  })

  if (!listing.products.length && (product.collection_id || categoryIds.length)) {
    listing = await listIcaCatalogProducts({
      exclude_product_id: product.id,
      limit: 4,
      order: "newest",
    })
  }

  const products = listing.products

  if (!products.length) {
    return null
  }

  return (
    <div className="product-page-constraint">
      <div className="flex flex-col items-center text-center mb-16">
        <span className="text-base-regular text-gray-600 mb-6">
          {dictionary.product.relatedProducts}
        </span>
        <p className="text-2xl-regular text-ui-fg-base max-w-lg">
          {dictionary.product.relatedProductsText}
        </p>
      </div>

      <ul className="grid grid-cols-2 small:grid-cols-3 medium:grid-cols-4 gap-x-6 gap-y-8">
        {products.map((related) => (
          <li key={related.id}>
            <IcaProductCard product={related} countryCode={countryCode} />
          </li>
        ))}
      </ul>
    </div>
  )
}
