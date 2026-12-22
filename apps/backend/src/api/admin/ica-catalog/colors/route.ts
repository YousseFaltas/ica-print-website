import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ICA_CATALOG_MODULE } from "../../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../../modules/ica-catalog/service"
import { createColorSwatchWorkflow } from "../../../../workflows/ica-catalog/create-color-swatch"
import { CreateColorSwatchBody, ListColorsQuery } from "../validators"

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, ListColorsQuery>,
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
    relations: ["region_assignments"],
  })

  const payload = colors.map((color) => ({
    id: color.id,
    slug: color.slug,
    name: color.name,
    name_ar: color.name_ar ?? null,
    family: color.family,
    hex: color.hex ?? null,
    swatch_image_url: color.swatch_image_url ?? null,
    fallback_hex: color.fallback_hex ?? null,
    finish: color.finish ?? null,
    finish_ar: color.finish_ar ?? null,
    is_archived: color.is_archived,
    reference_count: color.region_assignments?.length ?? 0,
  }))

  return res.status(200).json({ colors: payload, count: payload.length })
}

export async function POST(
  req: AuthenticatedMedusaRequest<CreateColorSwatchBody>,
  res: MedusaResponse
) {
  const { result } = await createColorSwatchWorkflow(req.scope).run({
    input: req.validatedBody,
  })

  return res.status(201).json({ color: result.color })
}
