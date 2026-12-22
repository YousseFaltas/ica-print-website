import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ICA_CATALOG_MODULE } from "../../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../../modules/ica-catalog/service"
import {
  ColorSwatchRecord,
  toPublicColorSwatch,
} from "../../../../lib/ica-catalog-rules"
import { ListColorsQuery } from "../../../admin/ica-catalog/validators"

export async function GET(
  req: MedusaRequest<unknown, ListColorsQuery>,
  res: MedusaResponse
) {
  const icaCatalogService =
    req.scope.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const query = req.validatedQuery ?? {}
  const filters: Record<string, unknown> = {}

  if (!query.include_archived) {
    filters.is_archived = false
  }
  if (query.family) {
    filters.family = query.family
  }

  const colors = await icaCatalogService.listIcaColorSwatches(filters, {
    order: { name: "ASC" },
  })

  const publicColors = colors.map((color) =>
    toPublicColorSwatch(color as unknown as ColorSwatchRecord)
  )

  return res.status(200).json({
    colors: publicColors,
    count: publicColors.length,
  })
}
