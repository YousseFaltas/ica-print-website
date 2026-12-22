"use client"

import { HttpTypes } from "@medusajs/types"
import { useMemo } from "react"
import ImageGallery from "."
import { useIcaSelection } from "../ica-selection/context"

const VariantImageGallery = ({
  product,
}: {
  product: HttpTypes.StoreProduct
}) => {
  const { details, selectedId, combinations } = useIcaSelection()

  const images = useMemo(() => {
    const explicit = details?.images
    const source = explicit?.length
      ? explicit
      : (product.images ?? []).map((image) => ({
          id: image.id,
          url: image.url,
          variant_ids: [] as string[],
        }))

    const combinationIds = new Set(
      combinations.map((combination) => combination.variant_id)
    )
    const isNeutral = (variantIds: string[]) =>
      variantIds.filter((id) => combinationIds.has(id)).length === 0

    const neutral = source.filter((image) => isNeutral(image.variant_ids))

    if (!selectedId) {
      return neutral
    }

    const assigned = source.filter((image) =>
      image.variant_ids.includes(selectedId)
    )

    if (!assigned.length) {
      return neutral
    }

    const visibleIds = new Set([
      ...assigned.map((image) => image.id),
      ...neutral.map((image) => image.id),
    ])

    return source.filter((image) => visibleIds.has(image.id))
  }, [details, product.images, selectedId, combinations])

  if (!images.length && product.thumbnail && !details?.images?.length) {
    return (
      <ImageGallery
        images={[{ id: "thumbnail", url: product.thumbnail } as HttpTypes.StoreProductImage]}
      />
    )
  }

  return (
    <div data-testid="ica-gallery" data-selected-variant={selectedId ?? ""}>
      <ImageGallery
        images={images.map(
          (image) =>
            ({
              id: image.id,
              url: image.url,
            }) as HttpTypes.StoreProductImage
        )}
      />
    </div>
  )
}

export default VariantImageGallery
