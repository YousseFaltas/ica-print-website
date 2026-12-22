import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  loadCartForReview,
  loadVariantCatalogDetails,
  reviewCart,
} from "../../../../../../lib/ica-cart-review"
import { ICA_QUOTED_UNIT_PRICE_KEY } from "../../../../../../lib/ica-print-snapshot"
import { updateCartLineMetadataWorkflow } from "../../../../../../workflows/ica-catalog/update-line-metadata"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const cart = await loadCartForReview(req.scope, req.params.id)

  if (!cart) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Cart '${req.params.id}' not found.`
    )
  }

  if (cart.completed_at) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This cart has already been completed."
    )
  }

  const items = cart.items ?? []
  const details = await loadVariantCatalogDetails(
    req.scope,
    items.map((item) => item.variant_id ?? "").filter(Boolean),
    cart.sales_channel_id,
    cart.region_id
  )

  const updates = items.flatMap((item) => {
    const variantDetails = item.variant_id ? details.get(item.variant_id) : undefined
    if (!variantDetails || variantDetails.current_price === null) {
      return []
    }
    return [
      {
        id: item.id,
        metadata: {
          ...(item.metadata ?? {}),
          [ICA_QUOTED_UNIT_PRICE_KEY]: variantDetails.current_price,
        },
      },
    ]
  })

  if (updates.length) {
    await updateCartLineMetadataWorkflow(req.scope).run({ input: { updates } })
  }

  const review = await reviewCart(req.scope, cart.id)
  return res.status(200).json(review)
}
