import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"
import { createRemoteLinkStep, emitEventStep } from "@medusajs/medusa/core-flows"
import { ICA_CATALOG_UPDATED_EVENT } from "./events"
import { ICA_CATALOG_MODULE } from "../../modules/ica-catalog"
import { upsertVariantPrintConfigStep } from "./steps/variant-print-config-steps"
import {
  ensureProductColorOptionStep,
  prepareCombinationStep,
  SaveCombinationInput,
  saveNativeVariantStep,
  syncVariantImagesStep,
  syncVariantStockLevelStep,
} from "./steps/combination-steps"

export const saveProductCombinationWorkflowId = "save-ica-product-combination"

export const saveProductCombinationWorkflow = createWorkflow(
  saveProductCombinationWorkflowId,
  function (input: SaveCombinationInput) {
    const prepared = prepareCombinationStep(input)

    const colorOption = ensureProductColorOptionStep({
      productId: prepared.productId,
      action: prepared.colorOptionAction,
      optionId: prepared.colorOptionId,
      newValue: prepared.colorOptionNewValue,
    })

    // When editing an existing variant on an already-published product, update
    // its ICA print config first so updateProductVariantsWorkflow's publish
    // validation hook validates against the new region assignments and mode.
    const existingVariantUpsert = when(
      "upsert-existing-variant-config-before-native-update",
      { prepared, colorOption },
      (data) => Boolean(data.prepared.existingVariantId)
    ).then(() => {
      const configInput = transform({ input, prepared }, (data) => ({
        variant_id: data.prepared.existingVariantId!,
        combination_name: data.input.combination_name,
        combination_name_ar: data.input.combination_name_ar,
        fulfillment_mode_override: data.input.fulfillment_mode_override,
        is_paused: data.input.is_paused,
        prep_min_days_override: data.input.prep_min_days_override,
        prep_max_days_override: data.input.prep_max_days_override,
        max_mto_quantity: data.input.max_mto_quantity,
        region_assignments: data.input.region_assignments,
      }))

      return upsertVariantPrintConfigStep(configInput).config({
        name: "upsert-existing-variant-print-config",
      })
    })

    const savedVariant = saveNativeVariantStep({
      productId: prepared.productId,
      colorOptionId: colorOption.optionId,
      preUpdatedConfig: existingVariantUpsert,
      existingVariantId: prepared.existingVariantId,
      combinationName: input.combination_name,
      sku: input.sku,
      egpPrice: input.egp_price,
      inventoryFlags: prepared.inventoryFlags,
      existingPrices: prepared.existingPrices,
    })

    const newVariantUpsert = when(
      "upsert-new-variant-config-after-native-create",
      { savedVariant },
      (data) => data.savedVariant.created
    ).then(() => {
      const configInput = transform({ input, savedVariant }, (data) => ({
        variant_id: data.savedVariant.variantId,
        combination_name: data.input.combination_name,
        combination_name_ar: data.input.combination_name_ar,
        fulfillment_mode_override: data.input.fulfillment_mode_override,
        is_paused: data.input.is_paused,
        prep_min_days_override: data.input.prep_min_days_override,
        prep_max_days_override: data.input.prep_max_days_override,
        max_mto_quantity: data.input.max_mto_quantity,
        region_assignments: data.input.region_assignments,
      }))

      return upsertVariantPrintConfigStep(configInput).config({
        name: "upsert-new-variant-print-config",
      })
    })

    const upsertedConfig = transform(
      { existingVariantUpsert, newVariantUpsert },
      (data) => data.existingVariantUpsert ?? data.newVariantUpsert
    )

    when(
      "link-created-variant-combination-config",
      { upsertedConfig },
      (data) => Boolean(data.upsertedConfig?.created)
    ).then(() => {
      const linkData = transform({ upsertedConfig, savedVariant }, (data) => [
        {
          [Modules.PRODUCT]: {
            product_variant_id: data.savedVariant.variantId,
          },
          [ICA_CATALOG_MODULE]: {
            ica_variant_print_config_id: data.upsertedConfig!.config.id,
          },
        },
      ])

      createRemoteLinkStep(linkData)
    })

    syncVariantImagesStep({
      variantId: savedVariant.variantId,
      existingImageIds: prepared.existingImageIds,
      desiredImageIds: input.image_ids,
    })

    syncVariantStockLevelStep({
      variantId: savedVariant.variantId,
      stockedQuantity: input.stocked_quantity,
      isNewVariant: savedVariant.created,
    })

    emitEventStep({
      eventName: ICA_CATALOG_UPDATED_EVENT,
      data: { source: "product-combination", product_id: prepared.productId },
    })

    const response = transform(
      { savedVariant, upsertedConfig },
      (data) => ({
        variant_id: data.savedVariant.variantId,
        created: data.savedVariant.created,
        print_config: data.upsertedConfig?.config ?? null,
        regions: data.upsertedConfig?.regions ?? [],
      })
    )

    return new WorkflowResponse(response)
  }
)

export default saveProductCombinationWorkflow
