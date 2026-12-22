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
  getInventoryFlagsForMode,
  validatePrepRange,
  validateProductPrintSpecInput,
} from "../../../lib/ica-catalog-rules"

export type UpsertProductPrintSpecInput = {
  product_id: string
  material: string
  material_ar?: string | null
  length_mm: number
  width_mm: number
  height_mm: number
  weight_g: number
  finish?: string | null
  finish_ar?: string | null
  care?: string | null
  care_ar?: string | null
  contents?: string | null
  contents_ar?: string | null
  assembly?: string | null
  assembly_ar?: string | null
  piece_count?: number | null
  intended_use?: string | null
  intended_use_ar?: string | null
  default_fulfillment_mode: IcaFulfillmentMode
  is_active?: boolean
  default_prep_min_days?: number | null
  default_prep_max_days?: number | null
}

type UpsertCompensation =
  | { created: true; id: string }
  | { created: false; previous: Record<string, unknown> }

export const upsertProductPrintSpecStepId = "upsert-product-print-spec"
export const upsertProductPrintSpecStep = createStep(
  upsertProductPrintSpecStepId,
  async (input: UpsertProductPrintSpecInput, { container }) => {
    validateProductPrintSpecInput(input)

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "status"],
      filters: { id: input.product_id },
    })

    if (!products.length) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product '${input.product_id}' not found.`
      )
    }

    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

    const payload = {
      product_id: input.product_id,
      material: input.material.trim(),
      material_ar: input.material_ar?.trim() || null,
      length_mm: input.length_mm,
      width_mm: input.width_mm,
      height_mm: input.height_mm,
      weight_g: input.weight_g,
      finish: input.finish?.trim() || null,
      finish_ar: input.finish_ar?.trim() || null,
      care: input.care?.trim() || null,
      care_ar: input.care_ar?.trim() || null,
      contents: input.contents?.trim() || null,
      contents_ar: input.contents_ar?.trim() || null,
      assembly: input.assembly?.trim() || null,
      assembly_ar: input.assembly_ar?.trim() || null,
      piece_count: input.piece_count ?? null,
      intended_use: input.intended_use?.trim() || null,
      intended_use_ar: input.intended_use_ar?.trim() || null,
      default_fulfillment_mode: input.default_fulfillment_mode,
      is_active: input.is_active ?? true,
      default_prep_min_days:
        input.default_fulfillment_mode === "made_to_order"
          ? input.default_prep_min_days ?? null
          : null,
      default_prep_max_days:
        input.default_fulfillment_mode === "made_to_order"
          ? input.default_prep_max_days ?? null
          : null,
    }

    // Ensure any existing variant configs that inherit product defaults still have valid prep ranges
    const variantConfigs = await icaCatalogService.listIcaVariantPrintConfigs({
      product_id: input.product_id,
    })

    for (const vc of variantConfigs) {
      const effectiveMode =
        vc.fulfillment_mode_override ?? payload.default_fulfillment_mode
      const effectiveMin =
        vc.prep_min_days_override ?? payload.default_prep_min_days
      const effectiveMax =
        vc.prep_max_days_override ?? payload.default_prep_max_days

      validatePrepRange(
        effectiveMode,
        effectiveMin,
        effectiveMax,
        `variant '${vc.combination_name}'`
      )
    }

    const existingList = await icaCatalogService.listIcaProductPrintSpecs({
      product_id: input.product_id,
    })
    const existing = existingList[0]

    if (existing) {
      const previous: Record<string, unknown> = {
        id: existing.id,
        product_id: existing.product_id,
        material: existing.material,
        material_ar: existing.material_ar,
        length_mm: existing.length_mm,
        width_mm: existing.width_mm,
        height_mm: existing.height_mm,
        weight_g: existing.weight_g,
        finish: existing.finish,
        finish_ar: existing.finish_ar,
        care: existing.care,
        care_ar: existing.care_ar,
        contents: existing.contents,
        contents_ar: existing.contents_ar,
        assembly: existing.assembly,
        assembly_ar: existing.assembly_ar,
        piece_count: existing.piece_count,
        intended_use: existing.intended_use,
        intended_use_ar: existing.intended_use_ar,
        default_fulfillment_mode: existing.default_fulfillment_mode,
        is_active: existing.is_active,
        default_prep_min_days: existing.default_prep_min_days,
        default_prep_max_days: existing.default_prep_max_days,
      }

      const updated = await icaCatalogService.updateIcaProductPrintSpecs({
        id: existing.id,
        ...payload,
      })

      return new StepResponse(
        { spec: updated, created: false },
        { created: false, previous } as UpsertCompensation
      )
    }

    const created = await icaCatalogService.createIcaProductPrintSpecs(payload)

    return new StepResponse(
      { spec: created, created: true },
      { created: true, id: created.id } as UpsertCompensation
    )
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return
    }
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

    if (compensation.created) {
      await icaCatalogService.deleteIcaProductPrintSpecs(compensation.id)
    } else {
      await icaCatalogService.updateIcaProductPrintSpecs(
        compensation.previous as never
      )
    }
  }
)

export type SyncInheritingVariantsInventoryInput = {
  product_id: string
  default_mode: IcaFulfillmentMode
}

export const syncInheritingVariantsInventoryStepId =
  "sync-inheriting-variants-inventory"
export const syncInheritingVariantsInventoryStep = createStep(
  syncInheritingVariantsInventoryStepId,
  async (input: SyncInheritingVariantsInventoryInput, { container }) => {
    const icaCatalogService =
      container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
    const productService = container.resolve(Modules.PRODUCT)

    const configs = await icaCatalogService.listIcaVariantPrintConfigs({
      product_id: input.product_id,
    })

    const inheritingVariantIds = configs
      .filter((c) => !c.fulfillment_mode_override)
      .map((c) => c.variant_id)

    if (inheritingVariantIds.length === 0) {
      return new StepResponse([], [])
    }

    const flags = getInventoryFlagsForMode(input.default_mode)
    const previousFlags: Array<{
      id: string
      manage_inventory: boolean
      allow_backorder: boolean
    }> = []

    for (const variantId of inheritingVariantIds) {
      const existing = await productService.retrieveProductVariant(variantId)
      if (
        existing.manage_inventory !== flags.manage_inventory ||
        existing.allow_backorder !== flags.allow_backorder
      ) {
        previousFlags.push({
          id: existing.id,
          manage_inventory: existing.manage_inventory,
          allow_backorder: existing.allow_backorder,
        })
        await productService.updateProductVariants(variantId, flags)
      }
    }

    return new StepResponse(inheritingVariantIds, previousFlags)
  },
  async (previousFlags, { container }) => {
    if (!previousFlags?.length) {
      return
    }
    const productService = container.resolve(Modules.PRODUCT)
    for (const prev of previousFlags) {
      await productService.updateProductVariants(prev.id, {
        manage_inventory: prev.manage_inventory,
        allow_backorder: prev.allow_backorder,
      })
    }
  }
)
