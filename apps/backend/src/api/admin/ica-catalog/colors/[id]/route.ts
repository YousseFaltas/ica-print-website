import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { ICA_CATALOG_MODULE } from "../../../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../../../modules/ica-catalog/service"
import { updateColorSwatchWorkflow } from "../../../../../workflows/ica-catalog/update-color-swatch"
import { deleteColorSwatchWorkflow } from "../../../../../workflows/ica-catalog/delete-color-swatch"
import { UpdateColorSwatchBody } from "../../validators"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { id } = req.params
  const icaCatalogService =
    req.scope.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const list = await icaCatalogService.listIcaColorSwatches(
    { id },
    { relations: ["region_assignments"] }
  )
  const color = list[0]

  if (!color) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Color swatch '${id}' not found.`
    )
  }

  return res.status(200).json({
    color: {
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
    },
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<UpdateColorSwatchBody>,
  res: MedusaResponse
) {
  const { id } = req.params

  const { result } = await updateColorSwatchWorkflow(req.scope).run({
    input: {
      id,
      ...req.validatedBody,
    },
  })

  return res.status(200).json({ color: result.color })
}

export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { id } = req.params

  const { result } = await deleteColorSwatchWorkflow(req.scope).run({
    input: { id },
  })

  return res.status(200).json(result)
}
