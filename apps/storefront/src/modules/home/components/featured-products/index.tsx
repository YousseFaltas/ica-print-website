import { listIcaCatalogProducts } from "@lib/data/ica-catalog"
import { getLocale } from "@lib/data/locale-actions"
import { getDictionary } from "@lib/i18n/dictionaries"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"
import InteractiveLink from "@modules/common/components/interactive-link"
import ProductRail from "@modules/home/components/featured-products/product-rail"
import IcaProductCard from "@modules/products/components/ica-product-card"

export default async function FeaturedProducts({
  collections,
  region,
  countryCode = "eg",
}: {
  collections: HttpTypes.StoreCollection[]
  region: HttpTypes.StoreRegion
  countryCode?: string
}) {
  if (collections.length) {
    const rails = await Promise.all(
      collections.map(async (collection) => {
        const listing = await listIcaCatalogProducts({
          collection_id: collection.id,
          limit: 1,
        })
        return listing.count > 0 ? collection : null
      })
    )
    const visible = rails.filter(
      (collection): collection is HttpTypes.StoreCollection => Boolean(collection)
    )

    if (visible.length) {
      return (
        <>
          {visible.map((collection) => (
            <li key={collection.id}>
              <ProductRail
                collection={collection}
                region={region}
                countryCode={countryCode}
              />
            </li>
          ))}
        </>
      )
    }
  }

  const dictionary = getDictionary(await getLocale())
  const { products } = await listIcaCatalogProducts({
    limit: 3,
    order: "newest",
  })

  if (!products.length) {
    return null
  }

  return (
    <li>
      <div className="content-container py-12 small:py-24">
        <div className="mb-8 flex justify-between">
          <Text className="txt-xlarge">{dictionary.catalog.allProducts}</Text>
          <InteractiveLink href="/store">{dictionary.catalog.viewAll}</InteractiveLink>
        </div>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-24 small:grid-cols-3 small:gap-y-36">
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
    </li>
  )
}
