import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { ICA_CATALOG_MODULE } from "../../../../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../../../../modules/ica-catalog/service"
import { upsertVariantPrintConfigWorkflow } from "../../../../../../workflows/ica-catalog/upsert-variant-print-config"
import { UpsertVariantPrintConfigBody } from "../../../validators"
import {
  ColorSwatchRecord,
  ProductPrintSpecRecord,
  toPublicVariantPrintConfig,
  VariantPrintConfigRecord,
} from "../../../../../../lib/ica-catalog-rules"
import { getAvailableStockByVariantId } from "../../../../../../lib/ica-inventory"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { id } = req.params
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product_id"],
    filters: { id },
  })

  const variant = variants[0] as
    | { id: string; product_id?: string | null }
    | undefined

  if (!variant?.product_id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Product variant '${id}' not found.`
    )
  }

  const icaCatalogService =
    req.scope.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const configs = await icaCatalogService.listIcaVariantPrintConfigs(
    { variant_id: id },
    { relations: ["region_assignments", "region_assignments.color_swatch"] }
  )
  const config = configs[0] ?? null

  if (!config) {
    return res.status(200).json({ variant_id: id, print_config: null })
  }

  const specs = await icaCatalogService.listIcaProductPrintSpecs({
    product_id: variant.product_id,
  })
  const spec = specs[0]

  const colors = await icaCatalogService.listIcaColorSwatches()
  const colorsById = new Map<string, ColorSwatchRecord>(
    colors.map((c) => [c.id, c as unknown as ColorSwatchRecord])
  )

  const stockByVariantId = await getAvailableStockByVariantId(req.scope, [id])

  return res.status(200).json({
    variant_id: id,
    print_config: spec
      ? toPublicVariantPrintConfig(
          spec as unknown as ProductPrintSpecRecord,
          config as unknown as VariantPrintConfigRecord,
          colorsById,
          stockByVariantId.get(id) ?? 0
        )
      : config,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<UpsertVariantPrintConfigBody>,
  res: MedusaResponse
) {
  const { id } = req.params

  const { result } = await upsertVariantPrintConfigWorkflow(req.scope).run({
    input: {
      variant_id: id,
      ...req.validatedBody,
    },
  })

  return res.status(200).json({
    variant_id: id,
    print_config: result.config,
    regions: result.regions,
  })
}
