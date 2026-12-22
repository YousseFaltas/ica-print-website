import { MedusaService } from "@medusajs/framework/utils"
import IcaManufacturingRevision from "./models/manufacturing-revision"
import IcaOrderManufacturingRevision from "./models/order-manufacturing-revision"

class IcaManufacturingModuleService extends MedusaService({
  IcaManufacturingRevision,
  IcaOrderManufacturingRevision,
}) {}

export default IcaManufacturingModuleService
