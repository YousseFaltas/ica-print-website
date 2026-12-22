import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { getOrderManufacturingDetails } from "../../../../../../../../lib/ica-order-manufacturing"
import { revisionNotFound, sendRevisionDownload } from "../../../../../download"
import { recordOrderManufacturingRevisionsWorkflow } from "../../../../../../../../workflows/ica-manufacturing/record-order-manufacturing-revisions"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  await recordOrderManufacturingRevisionsWorkflow(req.scope).run({
    input: { order_id: req.params.id, use_order_time: true },
  })

  const details = await getOrderManufacturingDetails(req.scope, req.params.id)
  const line = details?.lines.find(
    (entry) => entry.line_item_id === req.params.line_id
  )

  if (!line) {
    throw revisionNotFound(
      `Order line ${req.params.line_id} was not found on order ${req.params.id}`
    )
  }
  if (!line.revision) {
    throw revisionNotFound(
      "No manufacturing revision is saved for this order line"
    )
  }

  return sendRevisionDownload(res, line.revision)
}
