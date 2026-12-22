import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { ICA_CATALOG_MODULE } from "../../../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../../../modules/ica-catalog/service"
import {
  ColorSwatchRecord,
  ProductPrintSpecRecord,
  toPublicProductPrintSpec,
  toPublicVariantPrintConfig,
  VariantPrintConfigRecord,
} from "../../../../../lib/ica-catalog-rules"
import { getAvailableStockByVariantId } from "../../../../../lib/ica-inventory"

type StoreProductLookupRow = {
  id: string
  handle?: string | null
  status?: string | null
  sales_channels?: Array<{ id: string }> | null
  variants?: Array<{ id: string }> | null
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const filters = id.startsWith("prod_") ? { id } : { handle: id }

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "status", "sales_channels.id", "variants.id"],
    filters,
  })

  const product = (products as unknown as StoreProductLookupRow[]).find(
    (p) => p.status === "published"
  )

  if (!product) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Published product '${id}' not found.`
    )
  }

  const icaCatalogService =
    req.scope.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const specs = await icaCatalogService.listIcaProductPrintSpecs({
    product_id: product.id,
  })
  const spec = specs[0]

  if (!spec) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `ICA print specification not found for product '${product.id}'.`
    )
  }

  const variantConfigs = await icaCatalogService.listIcaVariantPrintConfigs(
    { product_id: product.id },
    { relations: ["region_assignments", "region_assignments.color_swatch"] }
  )

  const colorIds = Array.from(
    new Set(
      variantConfigs.flatMap((vc) =>
        (vc.region_assignments ?? [])
          .map(
            (r) =>
              (r as unknown as { color_swatch_id?: string }).color_swatch_id ??
              ""
          )
          .filter(Boolean)
      )
    )
  )

  const colors = colorIds.length
    ? await icaCatalogService.listIcaColorSwatches({ id: colorIds })
    : []
  const colorsById = new Map<string, ColorSwatchRecord>(
    colors.map((c) => [c.id, c as unknown as ColorSwatchRecord])
  )

  const salesChannelId = product.sales_channels?.[0]?.id ?? null
  const stockByVariantId = await getAvailableStockByVariantId(
    req.scope,
    variantConfigs.map((v) => v.variant_id),
    salesChannelId
  )

  const variantOrder = new Map(
    (product.variants ?? []).map((v, idx) => [v.id, idx])
  )

  const sortedConfigs = [...variantConfigs].sort(
    (a, b) =>
      (variantOrder.get(a.variant_id) ?? 999) -
      (variantOrder.get(b.variant_id) ?? 999)
  )

  const { data: productImages } = await query.graph({
    entity: "product_image",
    fields: ["id", "url", "rank", "variants.id"],
    filters: { product_id: product.id },
  })

  const images = [
    ...(productImages as Array<{
      id: string
      url: string
      rank?: number | null
      variants?: Array<{ id: string }> | null
    }>),
  ]
    .sort((a, b) => Number(a.rank ?? 0) - Number(b.rank ?? 0))
    .map((image) => ({
      id: image.id,
      url: image.url,
      variant_ids: (image.variants ?? []).map((variant) => variant.id),
    }))

  return res.status(200).json({
    product_id: product.id,
    handle: product.handle ?? null,
    images,
    print_spec: toPublicProductPrintSpec(
      spec as unknown as ProductPrintSpecRecord
    ),
    variants: sortedConfigs.map((vc) =>
      toPublicVariantPrintConfig(
        spec as unknown as ProductPrintSpecRecord,
        vc as unknown as VariantPrintConfigRecord,
        colorsById,
        stockByVariantId.get(vc.variant_id) ?? 0
      )
    ),
  })
}
