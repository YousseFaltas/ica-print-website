import { StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { MedusaContainer } from "@medusajs/framework/types"
import {
  createProductsWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import { ICA_CATALOG_MODULE } from "../../modules/ica-catalog"
import IcaCatalogModuleService from "../../modules/ica-catalog/service"
import {
  ColorSwatchRecord,
  ProductPrintSpecRecord,
  resolveFulfillmentSettings,
  validateConsistentProductRegionSets,
  validatePrepRange,
  validateProductPrintSpecInput,
  validateVariantRegionAssignments,
  VariantPrintConfigRecord,
} from "../../lib/ica-catalog-rules"

type ProductValidationRow = {
  id: string
  title?: string | null
  status?: string | null
  options?: Array<{ id: string; title?: string | null }> | null
  variants?: Array<{
    id: string
    title?: string | null
    sku?: string | null
    prices?: Array<{
      currency_code?: string | null
      amount?: number | string | null
    }> | null
  }> | null
}

async function validatePublishedProducts(
  productIds: string[],
  container: MedusaContainer
): Promise<void> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)))
  if (uniqueIds.length === 0) {
    return
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "status",
      "options.id",
      "options.title",
      "variants.id",
      "variants.title",
      "variants.sku",
      "variants.prices.currency_code",
      "variants.prices.amount",
    ],
    filters: { id: uniqueIds },
  })

  const publishedProducts = (
    products as unknown as ProductValidationRow[]
  ).filter((p) => p.status === "published")

  if (publishedProducts.length === 0) {
    return
  }

  const icaCatalogService =
    container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const publishedIds = publishedProducts.map((p) => p.id)
  const specs = await icaCatalogService.listIcaProductPrintSpecs({
    product_id: publishedIds,
  })
  const specsByProductId = new Map(specs.map((s) => [s.product_id, s]))

  const allVariantConfigs = await icaCatalogService.listIcaVariantPrintConfigs(
    { product_id: publishedIds },
    { relations: ["region_assignments"] }
  )
  const configsByVariantId = new Map(
    allVariantConfigs.map((c) => [c.variant_id, c])
  )

  const allColorIds = Array.from(
    new Set(
      allVariantConfigs.flatMap((c) =>
        (c.region_assignments ?? [])
          .map(
            (r) =>
              (r as unknown as { color_swatch_id?: string }).color_swatch_id ??
              ""
          )
          .filter(Boolean)
      )
    )
  )

  const colors = allColorIds.length
    ? await icaCatalogService.listIcaColorSwatches({ id: allColorIds })
    : []
  const colorsById = new Map<string, ColorSwatchRecord>(
    colors.map((c) => [c.id, c as unknown as ColorSwatchRecord])
  )

  for (const product of publishedProducts) {
    const label = product.title || product.id

    const spec = specsByProductId.get(product.id)
    if (!spec) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cannot publish product '${label}': physical print specifications and default fulfillment settings are required.`
      )
    }

    validateProductPrintSpecInput({
      material: spec.material,
      material_ar: spec.material_ar,
      length_mm: spec.length_mm,
      width_mm: spec.width_mm,
      height_mm: spec.height_mm,
      weight_g: spec.weight_g,
      piece_count: spec.piece_count,
      default_fulfillment_mode: spec.default_fulfillment_mode,
      is_active: spec.is_active,
      default_prep_min_days: spec.default_prep_min_days,
      default_prep_max_days: spec.default_prep_max_days,
    })

    const options = product.options ?? []
    if (
      options.length !== 1 ||
      options[0]?.title?.trim().toLowerCase() !== "color"
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cannot publish product '${label}': ICA products must define exactly one product option named 'Color' (no Size option).`
      )
    }

    const variants = product.variants ?? []
    if (variants.length === 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cannot publish product '${label}': at least one color combination variant is required.`
      )
    }

    const regionSets: Array<{ variantLabel: string; regionNames: string[] }> = []

    for (const variant of variants) {
      const variantLabel = variant.title || variant.sku || variant.id

      if (!variant.sku?.trim()) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Cannot publish product '${label}': variant '${variantLabel}' must have a SKU.`
        )
      }

      const hasEgpPrice = (variant.prices ?? []).some(
        (price) =>
          price.currency_code?.toLowerCase() === "egp" &&
          Number(price.amount ?? 0) > 0
      )

      if (!hasEgpPrice) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Cannot publish product '${label}': variant '${variantLabel}' must have a positive EGP price.`
        )
      }

      const config = configsByVariantId.get(variant.id)
      if (!config) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Cannot publish product '${label}': variant '${variantLabel}' is missing ICA color region configuration.`
        )
      }

      const assignments = (config.region_assignments ?? []).map((r) => ({
        region_name: r.region_name,
        region_name_ar: r.region_name_ar,
        color_swatch_id: (r as unknown as { color_swatch_id: string })
          .color_swatch_id,
        rank: r.rank,
      }))

      // Already-saved assignments may retain an archived color without blocking unrelated product edits
      const savedColorIds = new Set(assignments.map((a) => a.color_swatch_id))
      validateVariantRegionAssignments(assignments, colorsById, {
        allowArchivedColorIds: savedColorIds,
      })

      const resolved = resolveFulfillmentSettings(
        spec as unknown as ProductPrintSpecRecord,
        config as unknown as VariantPrintConfigRecord
      )

      validatePrepRange(
        resolved.mode,
        resolved.prep_min_days,
        resolved.prep_max_days,
        `variant '${config.combination_name}'`
      )

      regionSets.push({
        variantLabel: config.combination_name,
        regionNames: assignments.map((a) => a.region_name),
      })
    }

    validateConsistentProductRegionSets(regionSets)
  }
}

createProductsWorkflow.hooks.productsCreated(
  async ({ products }, { container }) => {
    await validatePublishedProducts(
      products.map((p) => p.id),
      container
    )
    return new StepResponse(undefined)
  }
)

updateProductsWorkflow.hooks.productsUpdated(
  async ({ products }, { container }) => {
    await validatePublishedProducts(
      products.map((p) => p.id),
      container
    )
    return new StepResponse(undefined)
  }
)

updateProductVariantsWorkflow.hooks.productVariantsUpdated(
  async ({ product_variants }, { container }) => {
    const productIds = product_variants
      .map((v) => v.product_id)
      .filter((id): id is string => Boolean(id))

    await validatePublishedProducts(productIds, container)
    return new StepResponse(undefined)
  }
)
