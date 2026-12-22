import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { createManufacturingRevisionWorkflow } from "../../../../../../workflows/ica-manufacturing/create-manufacturing-revision"
import {
  ManufacturingRevisionRecord,
  toAdminRevision,
} from "../../../../../../lib/ica-manufacturing"
import { CreateManufacturingRevisionBody } from "../../../validators"

type UploadedFile = {
  originalname: string
  buffer: Buffer
  size: number
}

export async function POST(
  req: AuthenticatedMedusaRequest<CreateManufacturingRevisionBody> & {
    file?: UploadedFile
  },
  res: MedusaResponse
) {
  if (!req.file) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "An STL file is required"
    )
  }

  const body = req.validatedBody
  const { result } = await createManufacturingRevisionWorkflow(req.scope).run({
    input: {
      product_id: req.params.id,
      variant_id: body.variant_id ?? null,
      design_version: body.design_version,
      print_duration_minutes: body.print_duration_minutes ?? null,
      filaments: body.filaments,
      total_production_cost_egp: body.total_production_cost_egp ?? null,
      notes: body.notes ?? null,
      stl_object_key: body.stl_object_key,
      file: {
        originalname: req.file.originalname,
        // Workflow inputs are serialized as JSON, which would turn a Buffer
        // into a plain object. Base64 keeps the file content intact.
        content_base64: Buffer.from(req.file.buffer).toString("base64"),
        size: req.file.size,
      },
    },
  })

  res.status(201).json({
    revision: toAdminRevision(result as unknown as ManufacturingRevisionRecord),
  })
}
