import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ICA_MANUFACTURING_MODULE } from "../../../../../../modules/ica-manufacturing"
import IcaManufacturingModuleService from "../../../../../../modules/ica-manufacturing/service"
import { ManufacturingRevisionRecord } from "../../../../../../lib/ica-manufacturing"
import { revisionNotFound, sendRevisionDownload } from "../../../download"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const service = req.scope.resolve<IcaManufacturingModuleService>(
    ICA_MANUFACTURING_MODULE
  )
  const [revision] = (await service.listIcaManufacturingRevisions({
    id: req.params.id,
  })) as unknown as ManufacturingRevisionRecord[]

  if (!revision) {
    throw revisionNotFound(`Manufacturing revision ${req.params.id} was not found`)
  }

  return sendRevisionDownload(res, revision)
}
