import { listIcaCatalogProducts } from "@lib/data/ica-catalog"
import { HttpTypes } from "@medusajs/types"
import IcaProductCard from "../ica-product-card"

export default async function ProductPreview({
  product,
  isFeatured,
  region: _region,
  countryCode = "eg",
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
  countryCode?: string
}) {
  const listing = await listIcaCatalogProducts({ id: product.id, limit: 1 })
  const icaProduct = listing.products.find((item) => item.id === product.id)

  if (!icaProduct) {
    return null
  }

  return (
    <IcaProductCard
      product={icaProduct}
      countryCode={countryCode}
      isFeatured={isFeatured}
    />
  )
}
