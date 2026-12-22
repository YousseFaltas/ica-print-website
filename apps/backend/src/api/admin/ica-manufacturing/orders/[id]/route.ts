import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { getOrderManufacturingDetails } from "../../../../../lib/ica-order-manufacturing"
import { toAdminRevision } from "../../../../../lib/ica-manufacturing"
import { revisionNotFound } from "../../download"
import { recordOrderManufacturingRevisionsWorkflow } from "../../../../../workflows/ica-manufacturing/record-order-manufacturing-revisions"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  await recordOrderManufacturingRevisionsWorkflow(req.scope).run({
    input: { order_id: req.params.id, use_order_time: true },
  })

  const details = await getOrderManufacturingDetails(req.scope, req.params.id)
  if (!details) {
    throw revisionNotFound(`Order ${req.params.id} was not found`)
  }

  res.json({
    order_id: details.order_id,
    lines: details.lines.map((line) => ({
      ...line,
      revision: line.revision ? toAdminRevision(line.revision) : null,
    })),
  })
}
