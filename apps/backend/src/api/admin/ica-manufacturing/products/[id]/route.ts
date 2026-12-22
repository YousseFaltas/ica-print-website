import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ICA_MANUFACTURING_MODULE } from "../../../../../modules/ica-manufacturing"
import IcaManufacturingModuleService from "../../../../../modules/ica-manufacturing/service"
import { ICA_CATALOG_MODULE } from "../../../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../../../modules/ica-catalog/service"
import {
  ManufacturingRevisionRecord,
  toAdminRevision,
} from "../../../../../lib/ica-manufacturing"

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const productId = req.params.id
  const service = req.scope.resolve<IcaManufacturingModuleService>(
    ICA_MANUFACTURING_MODULE
  )
  const catalog = req.scope.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const revisions = (await service.listIcaManufacturingRevisions(
    { product_id: productId },
    { order: { created_at: "DESC" } }
  )) as unknown as ManufacturingRevisionRecord[]

  const configs = await catalog.listIcaVariantPrintConfigs({
    product_id: productId,
  })

  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "title", "sku"],
    filters: { product_id: productId },
  })

  const combinations = configs.map((config) => {
    const variant = (
      variants as Array<{ id: string; title?: string | null; sku?: string | null }>
    ).find((entry) => entry.id === config.variant_id)
    const overrides = revisions.filter(
      (revision) => revision.variant_id === config.variant_id
    )
    return {
      variant_id: config.variant_id,
      combination_name: config.combination_name,
      sku: variant?.sku ?? null,
      current: overrides.find((revision) => revision.is_current)
        ? toAdminRevision(overrides.find((revision) => revision.is_current)!)
        : null,
      revisions: overrides.map(toAdminRevision),
    }
  })

  const productRevisions = revisions.filter(
    (revision) => (revision.variant_id ?? null) === null
  )

  res.json({
    product_id: productId,
    product_default: {
      current: productRevisions.find((revision) => revision.is_current)
        ? toAdminRevision(
            productRevisions.find((revision) => revision.is_current)!
          )
        : null,
      revisions: productRevisions.map(toAdminRevision),
    },
    combinations,
  })
}
