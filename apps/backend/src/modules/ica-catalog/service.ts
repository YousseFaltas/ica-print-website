import { MedusaService } from "@medusajs/framework/utils"
import IcaColorSwatch from "./models/color-swatch"
import IcaProductPrintSpec from "./models/product-print-spec"
import IcaVariantPrintConfig from "./models/variant-print-config"
import IcaVariantRegionAssignment from "./models/variant-region-assignment"

class IcaCatalogModuleService extends MedusaService({
  IcaColorSwatch,
  IcaProductPrintSpec,
  IcaVariantPrintConfig,
  IcaVariantRegionAssignment,
}) {}

export default IcaCatalogModuleService
