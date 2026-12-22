import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { saveProductCombinationWorkflow } from "../../../../../../workflows/ica-catalog/save-product-combination"
import { SaveProductCombinationBody } from "../../../validators"

export async function POST(
  req: AuthenticatedMedusaRequest<SaveProductCombinationBody>,
  res: MedusaResponse
) {
  const { id } = req.params

  const { result } = await saveProductCombinationWorkflow(req.scope).run({
    input: {
      product_id: id,
      ...req.validatedBody,
    },
  })

  return res.status(result.created ? 201 : 200).json(result)
}
