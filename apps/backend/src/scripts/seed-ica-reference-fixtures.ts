/**
 * Development & staging ONLY — seeds the 3 ICA reference products
 * (Vase, Panda, 3-variant Organizer) and 4 color swatches.
 *
 * Refuses to run when NODE_ENV === "production".
 * Re-running is idempotent: existing color slugs and product handles are skipped.
 *
 * Run with:
 *   cd apps/backend && pnpm exec medusa exec ./src/scripts/seed-ica-reference-fixtures.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  ICA_REFERENCE_COLORS,
  ICA_REFERENCE_PRODUCTS,
} from "../lib/ica-reference-fixtures"
import { ICA_CATALOG_MODULE } from "../modules/ica-catalog"
import IcaCatalogModuleService from "../modules/ica-catalog/service"
import { createColorSwatchWorkflow } from "../workflows/ica-catalog/create-color-swatch"
import { upsertProductPrintSpecWorkflow } from "../workflows/ica-catalog/upsert-product-print-spec"
import { upsertVariantPrintConfigWorkflow } from "../workflows/ica-catalog/upsert-variant-print-config"
import { getInventoryFlagsForMode } from "../lib/ica-catalog-rules"

export default async function seedIcaReferenceFixtures({
  container,
}: ExecArgs) {
  if (process.env.NODE_ENV === "production") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Reference fixtures must never be seeded in production."
    )
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const icaCatalogService =
    container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const { data: salesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  })
  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "address.country_code"],
  })

  const salesChannel = salesChannels[0]
  const shippingProfile = shippingProfiles[0]
  const egyptLocation =
    (
      stockLocations as unknown as Array<{
        id: string
        name: string
        address?: { country_code?: string | null } | null
      }>
    ).find((loc) => loc.address?.country_code?.toLowerCase() === "eg") ??
    stockLocations[0]

  if (!salesChannel || !shippingProfile || !egyptLocation) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Missing sales channel, shipping profile, or stock location. Run setup-egypt-store.ts first."
    )
  }

  // 1. Seed reference color swatches idempotently
  const existingColors = await icaCatalogService.listIcaColorSwatches()
  const colorIdBySlug = new Map(existingColors.map((c) => [c.slug, c.id]))

  for (const color of ICA_REFERENCE_COLORS) {
    if (colorIdBySlug.has(color.slug)) {
      continue
    }

    const { result } = await createColorSwatchWorkflow(container).run({
      input: {
        slug: color.slug,
        name: color.nameEn,
        name_ar: color.nameAr,
        family: color.family,
        hex: color.hex,
        finish: color.finish ?? null,
        is_archived: false,
      },
    })

    colorIdBySlug.set(color.slug, result.color.id)
    logger.info(`Created reference color '${color.nameEn}' (${result.color.id}).`)
  }

  // 2. Seed reference products idempotently (draft -> print spec -> variant configs -> inventory -> publish)
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
  })
  const existingHandles = new Set(
    existingProducts.map((p) => p.handle).filter(Boolean)
  )

  for (const fixture of ICA_REFERENCE_PRODUCTS) {
    if (existingHandles.has(fixture.handle)) {
      logger.info(`Reference product '${fixture.handle}' already exists; skipping.`)
      continue
    }

    const { result: createdProducts } = await createProductsWorkflow(
      container
    ).run({
      input: {
        products: [
          {
            title: fixture.titleEn,
            handle: fixture.handle,
            description: fixture.descriptionEn,
            material: fixture.material,
            weight: fixture.weightGrams,
            status: ProductStatus.DRAFT,
            shipping_profile_id: shippingProfile.id,
            sales_channels: [{ id: salesChannel.id }],
            options: [
              {
                title: "Color",
                values: fixture.variants.map((v) => v.combinationNameEn),
              },
            ],
            variants: fixture.variants.map((variant) => {
              const flags = getInventoryFlagsForMode(variant.mode)
              return {
                title: variant.combinationNameEn,
                sku: variant.sku,
                manage_inventory: flags.manage_inventory,
                allow_backorder: flags.allow_backorder,
                options: {
                  Color: variant.combinationNameEn,
                },
                prices: [
                  {
                    amount: variant.priceEgp,
                    currency_code: "egp",
                  },
                ],
              }
            }),
          },
        ],
      },
    })

    const createdProduct = createdProducts[0]

    await upsertProductPrintSpecWorkflow(container).run({
      input: {
        product_id: createdProduct.id,
        material: fixture.material,
        length_mm: fixture.lengthMm,
        width_mm: fixture.widthMm,
        height_mm: fixture.heightMm,
        weight_g: fixture.weightGrams,
        default_fulfillment_mode: fixture.defaultMode,
        is_active: true,
        default_prep_min_days: fixture.defaultPrepMinDays ?? null,
        default_prep_max_days: fixture.defaultPrepMaxDays ?? null,
      },
    })

    const variantsBySku = new Map(
      (createdProduct.variants ?? []).map((v) => [v.sku, v])
    )

    const inventoryLevelsToCreate: Array<{
      location_id: string
      inventory_item_id: string
      stocked_quantity: number
    }> = []

    for (const variantFixture of fixture.variants) {
      const createdVariant = variantsBySku.get(variantFixture.sku)
      if (!createdVariant) {
        continue
      }

      await upsertVariantPrintConfigWorkflow(container).run({
        input: {
          variant_id: createdVariant.id,
          combination_name: variantFixture.combinationNameEn,
          combination_name_ar: variantFixture.combinationNameAr,
          fulfillment_mode_override:
            variantFixture.mode !== fixture.defaultMode
              ? variantFixture.mode
              : null,
          is_paused: variantFixture.isPaused,
          prep_min_days_override: variantFixture.prepMinDays ?? null,
          prep_max_days_override: variantFixture.prepMaxDays ?? null,
          region_assignments: variantFixture.regions.map((region, idx) => ({
            region_name: region.regionNameEn,
            region_name_ar: region.regionNameAr,
            color_swatch_id: colorIdBySlug.get(region.colorSlug)!,
            rank: idx,
          })),
        },
      })

      const { data: variantInventoryRows } = await query.graph({
        entity: "product_variant",
        fields: ["id", "inventory_items.inventory_item_id"],
        filters: { id: createdVariant.id },
      })

      const inventoryItemId = (
        variantInventoryRows[0] as
          | { inventory_items?: Array<{ inventory_item_id?: string }> }
          | undefined
      )?.inventory_items?.[0]?.inventory_item_id

      if (inventoryItemId) {
        inventoryLevelsToCreate.push({
          location_id: egyptLocation.id,
          inventory_item_id: inventoryItemId,
          stocked_quantity: variantFixture.stockedQuantity,
        })
      }
    }

    if (inventoryLevelsToCreate.length > 0) {
      await createInventoryLevelsWorkflow(container).run({
        input: {
          inventory_levels: inventoryLevelsToCreate,
        },
      })
    }

    // Publish through updateProductsWorkflow so publication validation hook runs
    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: createdProduct.id,
            status: ProductStatus.PUBLISHED,
          },
        ],
      },
    })

    logger.info(
      `Seeded and published reference product '${fixture.titleEn}' (${createdProduct.id}).`
    )
  }

  logger.info("ICA reference fixtures seeding completed.")
}
