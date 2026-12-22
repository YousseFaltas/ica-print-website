import { listIcaCatalogProducts } from "@lib/data/ica-catalog"
import { getLocale } from "@lib/data/locale-actions"
import { getDictionary } from "@lib/i18n/dictionaries"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"

import InteractiveLink from "@modules/common/components/interactive-link"
import IcaProductCard from "@modules/products/components/ica-product-card"

export default async function ProductRail({
  collection,
  countryCode = "eg",
}: {
  collection: HttpTypes.StoreCollection
  region: HttpTypes.StoreRegion
  countryCode?: string
}) {
  const dictionary = getDictionary(await getLocale())
  const { products } = await listIcaCatalogProducts({
    collection_id: collection.id,
    limit: 3,
    order: "newest",
  })

  if (!products.length) {
    return null
  }

  return (
    <div className="content-container py-12 small:py-24">
      <div className="flex justify-between mb-8">
        <Text className="txt-xlarge">{collection.title}</Text>
        <InteractiveLink href={`/collections/${collection.handle}`}>
          {dictionary.catalog.viewAll}
        </InteractiveLink>
      </div>
      <ul className="grid grid-cols-2 small:grid-cols-3 gap-x-6 gap-y-24 small:gap-y-36">
        {products.map((product) => (
          <li key={product.id}>
            <IcaProductCard
              product={product}
              countryCode={countryCode}
              isFeatured
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
