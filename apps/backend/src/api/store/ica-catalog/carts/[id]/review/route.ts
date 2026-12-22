import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { reviewCart } from "../../../../../../lib/ica-cart-review"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const review = await reviewCart(req.scope, req.params.id)

  if (!review) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Cart '${req.params.id}' not found.`
    )
  }

  res.setHeader("Cache-Control", "no-store")
  return res.status(200).json(review)
}
