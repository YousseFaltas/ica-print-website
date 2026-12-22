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
  syncInheritingVariantsInventoryStep,
  UpsertProductPrintSpecInput,
  upsertProductPrintSpecStep,
} from "./steps/product-print-spec-steps"

export const upsertProductPrintSpecWorkflowId = "upsert-product-print-spec"

export const upsertProductPrintSpecWorkflow = createWorkflow(
  upsertProductPrintSpecWorkflowId,
  function (input: UpsertProductPrintSpecInput) {
    const upserted = upsertProductPrintSpecStep(input)

    when(
      "link-product-print-spec-when-created",
      { upserted },
      (data) => data.upserted.created
    ).then(() => {
      const linkData = transform({ upserted, input }, (data) => [
        {
          [Modules.PRODUCT]: {
            product_id: data.input.product_id,
          },
          [ICA_CATALOG_MODULE]: {
            ica_product_print_spec_id: data.upserted.spec.id,
          },
        },
      ])

      createRemoteLinkStep(linkData)
    })

    const syncInput = transform({ input }, (data) => ({
      product_id: data.input.product_id,
      default_mode: data.input.default_fulfillment_mode,
    }))

    syncInheritingVariantsInventoryStep(syncInput)

    emitEventStep({
      eventName: ICA_CATALOG_UPDATED_EVENT,
      data: { source: "product-print-spec", product_id: input.product_id },
    })

    const result = transform({ upserted }, (data) => ({
      spec: data.upserted.spec,
    }))

    return new WorkflowResponse(result)
  }
)

export default upsertProductPrintSpecWorkflow
