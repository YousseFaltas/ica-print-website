import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { ICA_CATALOG_MODULE } from "../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../modules/ica-catalog/service"
import { IcaFulfillmentMode } from "../../../modules/ica-catalog/models/product-print-spec"
import {
  ColorSwatchRecord,
  getInventoryFlagsForMode,
  RegionAssignmentValidationInput,
  validateConsistentProductRegionSets,
  validatePrepRange,
  validateVariantRegionAssignments,
} from "../../../lib/ica-catalog-rules"

export type UpsertVariantPrintConfigInput = {
  variant_id: string
  combination_name: string
  combination_name_ar?: string | null
  fulfillment_mode_override?: IcaFulfillmentMode | null
  is_paused?: boolean
  prep_min_days_override?: number | null
  prep_max_days_override?: number | null
  max_mto_quantity?: number | null
  region_assignments: RegionAssignmentValidationInput[]
}

type VariantConfigCompensation =
  | {
      created: true
      configId: string
    }
  | {
      created: false
      previousConfig: Record<string, unknown>
      previousRegions: Array<{
        variant_print_config_id: string
        color_swatch_id: string
        region_name: string
        region_name_ar: string | null
        rank: number
      }>
      createdRegionIds: string[]
    }

export const upsertVariantPrintConfigStepId = "upsert-variant-print-config"
export const upsertVariantPrintConfigStep = createStep(
  upsertVariantPrintConfigStepId,
  async (input: UpsertVariantPrintConfigInput, { container }) => {
    if (!input.combination_name?.trim()) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "combination_name is required."
      )
    }

    if (
      input.max_mto_quantity !== null &&
      input.max_mto_quantity !== undefined &&
      (!Number.isInteger(input.max_mto_quantity) || input.max_mto_quantity < 1)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "max_mto_quantity must be a positive integer."
      )
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["id", "product_id", "title", "product.status"],
      filters: { id: input.variant_id },
    })

    const variant = variants[0] as
      | {
          id: string
          product_id?: string | null
          title?: string | null
          product?: { status?: string | null } | null
        }
      | undefined

    if (!variant || !variant.product_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product variant '${input.variant_id}' not found.`
      )
    }

    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

    const productSpecList = await icaCatalogService.listIcaProductPrintSpecs({
      product_id: variant.product_id,
    })
    const productSpec = productSpecList[0]

    const effectiveMode: IcaFulfillmentMode =
      input.fulfillment_mode_override ??
      productSpec?.default_fulfillment_mode ??
      "made_to_order"

    const effectiveMin =
      input.prep_min_days_override !== undefined
        ? input.prep_min_days_override
        : productSpec?.default_prep_min_days ?? null
    const effectiveMax =
      input.prep_max_days_override !== undefined
        ? input.prep_max_days_override
        : productSpec?.default_prep_max_days ?? null

    validatePrepRange(
      effectiveMode,
      effectiveMin,
      effectiveMax,
      `variant '${input.combination_name.trim()}'`
    )

    const existingList = await icaCatalogService.listIcaVariantPrintConfigs(
      { variant_id: input.variant_id },
      { relations: ["region_assignments"] }
    )
    const existing = existingList[0]

    const existingColorIds = new Set<string>(
      (existing?.region_assignments ?? [])
        .map(
          (r) =>
            (r as unknown as { color_swatch_id?: string }).color_swatch_id ?? ""
        )
        .filter(Boolean)
    )

    const requestedColorIds = Array.from(
      new Set(input.region_assignments.map((r) => r.color_swatch_id))
    )

    const colorRecords = requestedColorIds.length
      ? await icaCatalogService.listIcaColorSwatches({
          id: requestedColorIds,
        })
      : []

    const colorsById = new Map<string, ColorSwatchRecord>(
      colorRecords.map((c) => [c.id, c as unknown as ColorSwatchRecord])
    )

    validateVariantRegionAssignments(input.region_assignments, colorsById, {
      allowArchivedColorIds: existingColorIds,
    })

    // If product is already published, enforce consistent region sets across all sibling variants
    if (variant.product?.status === "published") {
      const siblingConfigs = await icaCatalogService.listIcaVariantPrintConfigs(
        { product_id: variant.product_id },
        { relations: ["region_assignments"] }
      )

      const regionSets = siblingConfigs
        .filter((s) => s.variant_id !== input.variant_id)
        .map((s) => ({
          variantLabel: s.combination_name,
          regionNames: (s.region_assignments ?? []).map((r) => r.region_name),
        }))

      regionSets.push({
        variantLabel: input.combination_name.trim(),
        regionNames: input.region_assignments.map((r) => r.region_name),
      })

      validateConsistentProductRegionSets(regionSets)
    }

    const configPayload = {
      variant_id: input.variant_id,
      product_id: variant.product_id,
      combination_name: input.combination_name.trim(),
      combination_name_ar: input.combination_name_ar?.trim() || null,
      fulfillment_mode_override: input.fulfillment_mode_override ?? null,
      is_paused: Boolean(input.is_paused),
      prep_min_days_override: input.prep_min_days_override ?? null,
      prep_max_days_override: input.prep_max_days_override ?? null,
      max_mto_quantity: input.max_mto_quantity ?? null,
    }

    if (existing) {
      const previousConfig: Record<string, unknown> = {
        id: existing.id,
        variant_id: existing.variant_id,
        product_id: existing.product_id,
        combination_name: existing.combination_name,
        combination_name_ar: existing.combination_name_ar,
        fulfillment_mode_override: existing.fulfillment_mode_override,
        is_paused: existing.is_paused,
        prep_min_days_override: existing.prep_min_days_override,
        prep_max_days_override: existing.prep_max_days_override,
        max_mto_quantity: existing.max_mto_quantity,
      }

      const previousRegions = (existing.region_assignments ?? []).map((r) => ({
        variant_print_config_id: existing.id,
        color_swatch_id: (r as unknown as { color_swatch_id: string })
          .color_swatch_id,
        region_name: r.region_name,
        region_name_ar: r.region_name_ar ?? null,
        rank: r.rank,
      }))

      const updatedConfig =
        await icaCatalogService.updateIcaVariantPrintConfigs({
          id: existing.id,
          ...configPayload,
        })

      const oldRegionIds = (existing.region_assignments ?? []).map((r) => r.id)
      if (oldRegionIds.length > 0) {
        await icaCatalogService.deleteIcaVariantRegionAssignments(oldRegionIds)
      }

      const createdRegions =
        await icaCatalogService.createIcaVariantRegionAssignments(
          input.region_assignments.map((region, idx) => ({
            variant_print_config_id: existing.id,
            color_swatch_id: region.color_swatch_id,
            region_name: region.region_name.trim(),
            region_name_ar: region.region_name_ar?.trim() || null,
            rank: region.rank ?? idx,
          }))
        )

      return new StepResponse(
        {
          config: updatedConfig,
          regions: createdRegions,
          created: false,
          effectiveMode,
          variantId: input.variant_id,
        },
        {
          created: false,
          previousConfig,
          previousRegions,
          createdRegionIds: createdRegions.map((r) => r.id),
        } as VariantConfigCompensation
      )
    }

    const createdConfig =
      await icaCatalogService.createIcaVariantPrintConfigs(configPayload)

    const createdRegions =
      await icaCatalogService.createIcaVariantRegionAssignments(
        input.region_assignments.map((region, idx) => ({
          variant_print_config_id: createdConfig.id,
          color_swatch_id: region.color_swatch_id,
          region_name: region.region_name.trim(),
          region_name_ar: region.region_name_ar?.trim() || null,
          rank: region.rank ?? idx,
        }))
      )

    return new StepResponse(
      {
        config: createdConfig,
        regions: createdRegions,
        created: true,
        effectiveMode,
        variantId: input.variant_id,
      },
      {
        created: true,
        configId: createdConfig.id,
      } as VariantConfigCompensation
    )
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return
    }
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

    if (compensation.created) {
      await icaCatalogService.deleteIcaVariantPrintConfigs(compensation.configId)
      return
    }

    if (compensation.createdRegionIds.length > 0) {
      await icaCatalogService.deleteIcaVariantRegionAssignments(
        compensation.createdRegionIds
      )
    }
    await icaCatalogService.updateIcaVariantPrintConfigs(
      compensation.previousConfig as never
    )
    if (compensation.previousRegions.length > 0) {
      await icaCatalogService.createIcaVariantRegionAssignments(
        compensation.previousRegions
      )
    }
  }
)

export type SyncVariantInventoryFlagsInput = {
  variant_id: string
  mode: IcaFulfillmentMode
}

export const syncVariantInventoryFlagsStepId = "sync-variant-inventory-flags"
export const syncVariantInventoryFlagsStep = createStep(
  syncVariantInventoryFlagsStepId,
  async (input: SyncVariantInventoryFlagsInput, { container }) => {
    const productService = container.resolve(Modules.PRODUCT)
    const existing = await productService.retrieveProductVariant(
      input.variant_id
    )

    const previous = {
      id: existing.id,
      manage_inventory: existing.manage_inventory,
      allow_backorder: existing.allow_backorder,
    }

    const flags = getInventoryFlagsForMode(input.mode)

    if (
      existing.manage_inventory !== flags.manage_inventory ||
      existing.allow_backorder !== flags.allow_backorder
    ) {
      await productService.updateProductVariants(input.variant_id, flags)
    }

    return new StepResponse(flags, previous)
  },
  async (previous, { container }) => {
    if (!previous) {
      return
    }
    const productService = container.resolve(Modules.PRODUCT)
    await productService.updateProductVariants(previous.id, {
      manage_inventory: previous.manage_inventory,
      allow_backorder: previous.allow_backorder,
    })
  }
)
