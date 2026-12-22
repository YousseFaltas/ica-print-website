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
import {
  syncVariantInventoryFlagsStep,
  UpsertVariantPrintConfigInput,
  upsertVariantPrintConfigStep,
} from "./steps/variant-print-config-steps"

export const upsertVariantPrintConfigWorkflowId = "upsert-variant-print-config"

export const upsertVariantPrintConfigWorkflow = createWorkflow(
  upsertVariantPrintConfigWorkflowId,
  function (input: UpsertVariantPrintConfigInput) {
    const upserted = upsertVariantPrintConfigStep(input)

    when(
      "link-variant-print-config-when-created",
      { upserted },
      (data) => data.upserted.created
    ).then(() => {
      const linkData = transform({ upserted, input }, (data) => [
        {
          [Modules.PRODUCT]: {
            product_variant_id: data.input.variant_id,
          },
          [ICA_CATALOG_MODULE]: {
            ica_variant_print_config_id: data.upserted.config.id,
          },
        },
      ])

      createRemoteLinkStep(linkData)
    })

    const syncInput = transform({ upserted }, (data) => ({
      variant_id: data.upserted.variantId,
      mode: data.upserted.effectiveMode,
    }))

    syncVariantInventoryFlagsStep(syncInput)

    emitEventStep({
      eventName: ICA_CATALOG_UPDATED_EVENT,
      data: { source: "variant-print-config", variant_id: input.variant_id },
    })

    const result = transform({ upserted }, (data) => ({
      config: data.upserted.config,
      regions: data.upserted.regions,
    }))

    return new WorkflowResponse(result)
  }
)

export default upsertVariantPrintConfigWorkflow
