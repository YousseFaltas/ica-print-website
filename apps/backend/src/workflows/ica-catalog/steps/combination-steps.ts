import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  batchVariantImagesWorkflow,
  createAndLinkProductOptionsToProductWorkflow,
  createInventoryLevelsWorkflow,
  createProductVariantsWorkflow,
  deleteProductVariantsWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductOptionsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import { ICA_CATALOG_MODULE } from "../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../modules/ica-catalog/service"
import { IcaFulfillmentMode } from "../../../modules/ica-catalog/models/product-print-spec"
import {
  ColorSwatchRecord,
  getInventoryFlagsForMode,
  ProductPrintSpecRecord,
  RegionAssignmentValidationInput,
  resolveFulfillmentSettings,
  validateConsistentProductRegionSets,
  validatePrepRange,
  validateVariantRegionAssignments,
} from "../../../lib/ica-catalog-rules"

export type SaveCombinationInput = {
  product_id: string
  variant_id?: string
  combination_name: string
  combination_name_ar?: string | null
  sku: string
  egp_price: number
  fulfillment_mode_override?: IcaFulfillmentMode | null
  is_paused?: boolean
  prep_min_days_override?: number | null
  prep_max_days_override?: number | null
  max_mto_quantity?: number | null
  stocked_quantity?: number | null
  image_ids?: string[]
  region_assignments: RegionAssignmentValidationInput[]
}

type PreparedCombinationData = {
  productId: string
  existingVariantId: string | null
  effectiveMode: IcaFulfillmentMode
  inventoryFlags: {
    manage_inventory: boolean
    allow_backorder: boolean
  }
  colorOptionAction: "create" | "update" | "rename_and_update" | "noop"
  colorOptionId: string | null
  colorOptionNewValue: string | null
  existingPrices: Array<{
    id?: string
    currency_code: string
    amount: number
  }>
  existingImageIds: string[]
  validProductImageIds: string[]
}

export const prepareCombinationStepId = "prepare-ica-combination"
export const prepareCombinationStep = createStep(
  prepareCombinationStepId,
  async (input: SaveCombinationInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

    const { data: products } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "title",
        "images.id",
        "images.variants.id",
        "options.id",
        "options.title",
        "options.values.value",
        "variants.id",
        "variants.sku",
        "variants.title",
        "variants.prices.id",
        "variants.prices.currency_code",
        "variants.prices.amount",
      ],
      filters: { id: input.product_id },
    })

    const product = products[0] as
      | {
          id: string
          title?: string
          images?: Array<{
            id: string
            variants?: Array<{ id: string }> | null
          }>
          options?: Array<{
            id: string
            title: string
            values?: Array<{ value: string }>
          }>
          variants?: Array<{
            id: string
            sku?: string | null
            title?: string | null
            prices?: Array<{
              id?: string
              currency_code?: string | null
              amount?: number | string | null
            }>
          }>
        }
      | undefined

    if (!product) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product '${input.product_id}' not found.`
      )
    }

    const specs = await icaCatalogService.listIcaProductPrintSpecs({
      product_id: input.product_id,
    })
    const spec = specs[0]

    if (!spec) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Save Physical Specifications and Default Fulfillment before adding combinations."
      )
    }

    const trimmedName = input.combination_name.trim()
    const trimmedSku = input.sku.trim()

    if (!trimmedName) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Combination name is required."
      )
    }

    if (!trimmedSku) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "SKU is required.")
    }

    if (!Number.isFinite(input.egp_price) || input.egp_price <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "EGP price must be a positive number."
      )
    }

    const existingVariant = input.variant_id
      ? (product.variants ?? []).find((v) => v.id === input.variant_id)
      : undefined

    if (input.variant_id && !existingVariant) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Variant '${input.variant_id}' does not belong to product '${input.product_id}'.`
      )
    }

    const effectiveMode: IcaFulfillmentMode =
      input.fulfillment_mode_override ??
      (spec.default_fulfillment_mode as IcaFulfillmentMode)

    const resolvedFulfillment = resolveFulfillmentSettings(
      spec as unknown as ProductPrintSpecRecord,
      {
        fulfillment_mode_override: input.fulfillment_mode_override ?? null,
        is_paused: Boolean(input.is_paused),
        prep_min_days_override: input.prep_min_days_override ?? null,
        prep_max_days_override: input.prep_max_days_override ?? null,
        max_mto_quantity: input.max_mto_quantity ?? null,
      }
    )

    validatePrepRange(
      effectiveMode,
      resolvedFulfillment.prep_min_days,
      resolvedFulfillment.prep_max_days
    )

    // Pre-validate colors & regions before mutating Medusa core
    const existingConfigs = await icaCatalogService.listIcaVariantPrintConfigs(
      { product_id: input.product_id },
      { relations: ["region_assignments"] }
    )

    const existingConfigForVariant = input.variant_id
      ? existingConfigs.find((c) => c.variant_id === input.variant_id)
      : undefined

    const existingColorIds = new Set(
      (existingConfigForVariant?.region_assignments ?? []).map(
        (r) =>
          (r as unknown as { color_swatch_id?: string }).color_swatch_id ?? ""
      )
    )

    const requestedColorIds = Array.from(
      new Set(input.region_assignments.map((r) => r.color_swatch_id))
    )
    const foundColors = await icaCatalogService.listIcaColorSwatches({
      id: requestedColorIds,
    })
    const validColorsById = new Map<string, ColorSwatchRecord>(
      foundColors.map((c) => [c.id, c as unknown as ColorSwatchRecord])
    )

    validateVariantRegionAssignments(
      input.region_assignments,
      validColorsById,
      { allowArchivedColorIds: existingColorIds }
    )

    const siblingVariants = existingConfigs
      .filter((c) => c.variant_id !== input.variant_id)
      .map((c) => ({
        variantLabel: c.combination_name,
        regionNames: (c.region_assignments ?? []).map((r) => r.region_name),
      }))

    validateConsistentProductRegionSets([
      ...siblingVariants,
      {
        variantLabel: trimmedName,
        regionNames: input.region_assignments.map((r) => r.region_name),
      },
    ])

    // Determine Color option state using product module service so option.values
    // reflects per-product allowed values in Medusa v2.16+.
    const productModuleService = container.resolve(Modules.PRODUCT)
    const productWithOptions = await productModuleService.retrieveProduct(
      input.product_id,
      { relations: ["options.values"] }
    )
    const options = productWithOptions.options ?? []
    const colorOption = options.find(
      (o) => o.title.trim().toLowerCase() === "color"
    )
    const defaultOption =
      !colorOption &&
      options.length === 1 &&
      options[0].title.trim().toLowerCase() === "default option"
        ? options[0]
        : undefined

    let colorOptionAction:
      | "create"
      | "update"
      | "rename_and_update"
      | "noop" = "noop"
    let colorOptionId: string | null = null
    let colorOptionNewValue: string | null = null

    if (colorOption) {
      colorOptionId = colorOption.id
      const existingValues = (colorOption.values ?? []).map((v) => v.value)
      if (!existingValues.includes(trimmedName)) {
        colorOptionAction = "update"
        colorOptionNewValue = trimmedName
      }
    } else if (defaultOption) {
      colorOptionId = defaultOption.id
      const existingValues = (defaultOption.values ?? []).map((v) => v.value)
      colorOptionAction = "rename_and_update"
      colorOptionNewValue = existingValues.includes(trimmedName)
        ? null
        : trimmedName
    } else {
      colorOptionAction = "create"
      colorOptionNewValue = trimmedName
    }

    const validProductImageIds = (product.images ?? []).map((img) => img.id)
    if (input.image_ids?.length) {
      const validSet = new Set(validProductImageIds)
      for (const imgId of input.image_ids) {
        if (!validSet.has(imgId)) {
          throw new MedusaError(
            MedusaError.Types.INVALID_DATA,
            `Image '${imgId}' does not belong to product '${input.product_id}'.`
          )
        }
      }
    }

    const existingPrices = (existingVariant?.prices ?? [])
      .filter((p) => Boolean(p.currency_code))
      .map((p) => ({
        id: p.id,
        currency_code: String(p.currency_code).toLowerCase(),
        amount: Number(p.amount ?? 0),
      }))

    let existingImageIds: string[] = []
    if (existingVariant) {
      const { data: productImagesWithVariants } = await query.graph({
        entity: "product_image",
        fields: ["id", "variants.id"],
        filters: { product_id: input.product_id },
      })
      existingImageIds = (
        productImagesWithVariants as Array<{
          id: string
          variants?: Array<{ id: string }> | null
        }>
      )
        .filter((img) =>
          (img.variants ?? []).some((v) => v.id === existingVariant.id)
        )
        .map((img) => img.id)
    }

    const prepared: PreparedCombinationData = {
      productId: input.product_id,
      existingVariantId: existingVariant?.id ?? null,
      effectiveMode,
      inventoryFlags: getInventoryFlagsForMode(effectiveMode),
      colorOptionAction,
      colorOptionId,
      colorOptionNewValue,
      existingPrices,
      existingImageIds,
      validProductImageIds,
    }

    return new StepResponse(prepared)
  }
)

export const ensureProductColorOptionStepId = "ensure-ica-product-color-option"
export const ensureProductColorOptionStep = createStep(
  ensureProductColorOptionStepId,
  async (
    input: {
      productId: string
      action: "create" | "update" | "rename_and_update" | "noop"
      optionId: string | null
      newValue: string | null
    },
    { container }
  ) => {
    if (input.action === "noop") {
      return new StepResponse({ optionId: input.optionId })
    }

    if (input.action === "create") {
      await createAndLinkProductOptionsToProductWorkflow(container).run({
        input: {
          product_id: input.productId,
          add: [
            {
              title: "Color",
              values: input.newValue ? [input.newValue] : [],
            },
          ],
        },
      })
      return new StepResponse({ optionId: input.optionId })
    }

    if (input.action === "rename_and_update") {
      await updateProductOptionsWorkflow(container).run({
        input: {
          selector: { id: input.optionId! },
          update: {
            title: "Color",
          },
        },
      })
    }

    if (input.newValue) {
      await createAndLinkProductOptionsToProductWorkflow(container).run({
        input: {
          product_id: input.productId,
          update: [
            {
              product_option_id: input.optionId!,
              add: [{ value: input.newValue }],
            },
          ],
        },
      })
    }

    return new StepResponse({ optionId: input.optionId })
  }
)

export const saveNativeVariantStepId = "save-ica-native-variant"
export const saveNativeVariantStep = createStep(
  saveNativeVariantStepId,
  async (
    input: {
      productId: string
      colorOptionId: string | null
      preUpdatedConfig?: unknown
      existingVariantId: string | null
      combinationName: string
      sku: string
      egpPrice: number
      inventoryFlags: {
        manage_inventory: boolean
        allow_backorder: boolean
      }
      existingPrices: Array<{
        id?: string
        currency_code: string
        amount: number
      }>
    },
    { container }
  ) => {
    const trimmedName = input.combinationName.trim()
    const trimmedSku = input.sku.trim()

    if (!input.existingVariantId) {
      const {
        result: [created],
      } = await createProductVariantsWorkflow(container).run({
        input: {
          product_variants: [
            {
              product_id: input.productId,
              title: trimmedName,
              sku: trimmedSku,
              manage_inventory: input.inventoryFlags.manage_inventory,
              allow_backorder: input.inventoryFlags.allow_backorder,
              options: {
                Color: trimmedName,
              },
              prices: [
                {
                  currency_code: "egp",
                  amount: input.egpPrice,
                },
              ],
            },
          ],
        },
      })

      return new StepResponse<
        { variantId: string; created: boolean },
        { createdVariantId: string | null }
      >(
        { variantId: created.id, created: true },
        { createdVariantId: created.id }
      )
    }

    const otherPrices = input.existingPrices
      .filter((p) => p.currency_code !== "egp")
      .map((p) => ({
        id: p.id,
        currency_code: p.currency_code,
        amount: p.amount,
      }))

    const existingEgpPrice = input.existingPrices.find(
      (p) => p.currency_code === "egp"
    )

    const mergedPrices = [
      ...otherPrices,
      {
        ...(existingEgpPrice?.id ? { id: existingEgpPrice.id } : {}),
        currency_code: "egp",
        amount: input.egpPrice,
      },
    ]

    await updateProductVariantsWorkflow(container).run({
      input: {
        product_variants: [
          {
            id: input.existingVariantId,
            title: trimmedName,
            sku: trimmedSku,
            manage_inventory: input.inventoryFlags.manage_inventory,
            allow_backorder: input.inventoryFlags.allow_backorder,
            options: {
              Color: trimmedName,
            },
            prices: mergedPrices,
          },
        ],
      },
    })

    return new StepResponse<
      { variantId: string; created: boolean },
      { createdVariantId: string | null }
    >(
      { variantId: input.existingVariantId, created: false },
      { createdVariantId: null }
    )
  },
  async (
    compensation: { createdVariantId: string | null } | undefined,
    { container }
  ) => {
    if (!compensation?.createdVariantId) {
      return
    }
    await deleteProductVariantsWorkflow(container).run({
      input: { ids: [compensation.createdVariantId] },
    })
  }
)

export const syncVariantImagesStepId = "sync-ica-variant-images"
export const syncVariantImagesStep = createStep(
  syncVariantImagesStepId,
  async (
    input: {
      variantId: string
      existingImageIds: string[]
      desiredImageIds?: string[]
    },
    { container }
  ) => {
    if (input.desiredImageIds === undefined) {
      return new StepResponse({ synced: false })
    }

    const existingSet = new Set(input.existingImageIds)
    const desiredSet = new Set(input.desiredImageIds)

    const add = input.desiredImageIds.filter((id) => !existingSet.has(id))
    const remove = input.existingImageIds.filter((id) => !desiredSet.has(id))

    if (add.length === 0 && remove.length === 0) {
      return new StepResponse({ synced: false })
    }

    await batchVariantImagesWorkflow(container).run({
      input: {
        variant_id: input.variantId,
        add,
        remove,
      },
    })

    return new StepResponse({ synced: true })
  }
)

export const syncVariantStockLevelStepId = "sync-ica-variant-stock-level"
export const syncVariantStockLevelStep = createStep(
  syncVariantStockLevelStepId,
  async (
    input: {
      variantId: string
      stockedQuantity?: number | null
      isNewVariant: boolean
    },
    { container }
  ) => {
    const targetQuantity =
      input.stockedQuantity !== undefined && input.stockedQuantity !== null
        ? input.stockedQuantity
        : input.isNewVariant
          ? 0
          : null

    if (targetQuantity === null) {
      return new StepResponse({ synced: false })
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: variantRows } = await query.graph({
      entity: "product_variant",
      fields: ["id", "inventory_items.inventory_item_id"],
      filters: { id: input.variantId },
    })

    const inventoryItemId = (
      variantRows[0] as
        | { inventory_items?: Array<{ inventory_item_id?: string }> }
        | undefined
    )?.inventory_items?.[0]?.inventory_item_id

    if (!inventoryItemId) {
      return new StepResponse({ synced: false })
    }

    const { data: locations } = await query.graph({
      entity: "stock_location",
      fields: ["id", "name", "address.country_code"],
    })

    const stockLocations = locations as unknown as Array<{
      id: string
      name: string
      address?: { country_code?: string | null } | null
    }>

    const targetLocation =
      stockLocations.find(
        (l) => l.address?.country_code?.toLowerCase() === "eg"
      ) ?? stockLocations[0]

    if (!targetLocation) {
      return new StepResponse({ synced: false })
    }

    const inventoryService = container.resolve(Modules.INVENTORY)
    const existingLevels = await inventoryService.listInventoryLevels({
      inventory_item_id: inventoryItemId,
      location_id: targetLocation.id,
    })

    if (existingLevels.length > 0) {
      const level = existingLevels[0]
      await updateInventoryLevelsWorkflow(container).run({
        input: {
          updates: [
            {
              id: level.id,
              inventory_item_id: inventoryItemId,
              location_id: targetLocation.id,
              stocked_quantity: targetQuantity,
            },
          ],
        },
      })
    } else {
      await createInventoryLevelsWorkflow(container).run({
        input: {
          inventory_levels: [
            {
              inventory_item_id: inventoryItemId,
              location_id: targetLocation.id,
              stocked_quantity: targetQuantity,
            },
          ],
        },
      })
    }

    return new StepResponse({ synced: true, stocked_quantity: targetQuantity })
  }
)
