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
import { upsertProductPrintSpecWorkflow } from "../../../../../../workflows/ica-catalog/upsert-product-print-spec"
import { UpsertProductPrintSpecBody } from "../../../validators"
import {
  ColorSwatchRecord,
  ProductPrintSpecRecord,
  toPublicProductPrintSpec,
  toPublicVariantPrintConfig,
  VariantPrintConfigRecord,
} from "../../../../../../lib/ica-catalog-rules"
import { getAvailableStockByVariantId } from "../../../../../../lib/ica-inventory"

type AdminProductGraphRow = {
  id: string
  title?: string | null
  description?: string | null
  status?: string | null
  thumbnail?: string | null
  images?: Array<{ id: string; url: string; rank?: number | null }> | null
  options?: Array<{ id: string; title?: string | null }> | null
  variants?: Array<{
    id: string
    title?: string | null
    sku?: string | null
    thumbnail?: string | null
    manage_inventory?: boolean | null
    allow_backorder?: boolean | null
    prices?: Array<{
      currency_code?: string | null
      amount?: number | string | null
    }> | null
    images?: Array<{ id: string; url: string }> | null
    inventory_items?: Array<{
      inventory?: {
        location_levels?: Array<{
          stocked_quantity?: number | null
          reserved_quantity?: number | null
        }> | null
      } | null
    }> | null
  }> | null
}

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { id } = req.params
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "description",
      "status",
      "thumbnail",
      "images.id",
      "images.url",
      "images.rank",
      "options.id",
      "options.title",
      "variants.id",
      "variants.title",
      "variants.sku",
      "variants.thumbnail",
      "variants.manage_inventory",
      "variants.allow_backorder",
      "variants.prices.currency_code",
      "variants.prices.amount",
      "variants.images.id",
      "variants.images.url",
      "variants.inventory_items.inventory.location_levels.stocked_quantity",
      "variants.inventory_items.inventory.location_levels.reserved_quantity",
    ],
    filters: { id },
  })

  const product = products[0] as AdminProductGraphRow | undefined

  if (!product) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Product '${id}' not found.`
    )
  }

  const icaCatalogService =
    req.scope.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const specs = await icaCatalogService.listIcaProductPrintSpecs({
    product_id: id,
  })
  const spec = specs[0] ?? null

  const variantConfigs = await icaCatalogService.listIcaVariantPrintConfigs(
    { product_id: id },
    { relations: ["region_assignments", "region_assignments.color_swatch"] }
  )
  const configsByVariantId = new Map(
    variantConfigs.map((vc) => [vc.variant_id, vc])
  )

  const nativeVariants = product.variants ?? []
  const stockByVariantId = await getAvailableStockByVariantId(
    req.scope,
    nativeVariants.map((v) => v.id)
  )

  // Query product_image with variants.id to get only explicit variant-image
  // assignments (Product.variants.images and ProductVariant.images merge
  // unassigned general product images into every variant).
  const explicitImagesByVariantId = new Map<
    string,
    Array<{ id: string; url: string }>
  >()
  if (nativeVariants.length > 0) {
    const { data: productImagesWithVariants } = await query.graph({
      entity: "product_image",
      fields: ["id", "url", "rank", "variants.id"],
      filters: { product_id: id },
    })
    const sortedImages = [
      ...(productImagesWithVariants as Array<{
        id: string
        url: string
        rank?: number | null
        variants?: Array<{ id: string }> | null
      }>),
    ].sort((a, b) => Number(a.rank ?? 0) - Number(b.rank ?? 0))
    for (const img of sortedImages) {
      for (const assignedVariant of img.variants ?? []) {
        const list = explicitImagesByVariantId.get(assignedVariant.id) ?? []
        list.push({ id: img.id, url: img.url })
        explicitImagesByVariantId.set(assignedVariant.id, list)
      }
    }
  }

  const colors = await icaCatalogService.listIcaColorSwatches()
  const colorsById = new Map<string, ColorSwatchRecord>(
    colors.map((c) => [c.id, c as unknown as ColorSwatchRecord])
  )

  const variantsPayload = nativeVariants.map((variant) => {
    const egpPriceRow = (variant.prices ?? []).find(
      (p) => p.currency_code?.toLowerCase() === "egp"
    )
    const stockedQuantity = (variant.inventory_items ?? []).reduce(
      (sum, item) =>
        sum +
        (item.inventory?.location_levels ?? []).reduce(
          (levelSum, lvl) => levelSum + Number(lvl.stocked_quantity ?? 0),
          0
        ),
      0
    )

    const explicitImages = explicitImagesByVariantId.get(variant.id) ?? []
    const availableStock = stockByVariantId.get(variant.id) ?? 0
    const rawConfig = configsByVariantId.get(variant.id)
    const resolvedConfig =
      spec && rawConfig
        ? toPublicVariantPrintConfig(
            spec as unknown as ProductPrintSpecRecord,
            rawConfig as unknown as VariantPrintConfigRecord,
            colorsById,
            availableStock
          )
        : null

    return {
      variant_id: variant.id,
      title: variant.title ?? "",
      sku: variant.sku ?? null,
      egp_price:
        egpPriceRow?.amount !== undefined && egpPriceRow?.amount !== null
          ? Number(egpPriceRow.amount)
          : null,
      thumbnail:
        variant.thumbnail ??
        explicitImages[0]?.url ??
        product.thumbnail ??
        null,
      image_ids: explicitImages.map((img) => img.id),
      stocked_quantity: stockedQuantity,
      available_stock: availableStock,
      fulfillment_mode_override: rawConfig?.fulfillment_mode_override ?? null,
      prep_min_days_override: rawConfig?.prep_min_days_override ?? null,
      prep_max_days_override: rawConfig?.prep_max_days_override ?? null,
      max_mto_quantity: rawConfig?.max_mto_quantity ?? null,
      is_paused: Boolean(rawConfig?.is_paused),
      print_config: resolvedConfig,
    }
  })

  const productImages = [...(product.images ?? [])]
    .sort((a, b) => Number(a.rank ?? 0) - Number(b.rank ?? 0))
    .map((img) => ({ id: img.id, url: img.url }))

  return res.status(200).json({
    product_id: id,
    product_status: product.status ?? "draft",
    product_options: (product.options ?? []).map((o) => ({
      id: o.id,
      title: o.title ?? "",
    })),
    product_images: productImages,
    print_spec: spec
      ? toPublicProductPrintSpec(spec as unknown as ProductPrintSpecRecord)
      : null,
    variants: variantsPayload,
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<UpsertProductPrintSpecBody>,
  res: MedusaResponse
) {
  const { id } = req.params

  const { result } = await upsertProductPrintSpecWorkflow(req.scope).run({
    input: {
      product_id: id,
      ...req.validatedBody,
    },
  })

  return res.status(200).json({
    print_spec: toPublicProductPrintSpec(
      result.spec as unknown as ProductPrintSpecRecord
    ),
  })
}
