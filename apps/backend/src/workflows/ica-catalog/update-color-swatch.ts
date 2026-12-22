import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  updateColorSwatchStep,
  UpdateColorSwatchStepInput,
} from "./steps/color-swatch-steps"
import { ICA_CATALOG_UPDATED_EVENT } from "./events"

export const updateColorSwatchWorkflowId = "update-color-swatch"

export const updateColorSwatchWorkflow = createWorkflow(
  updateColorSwatchWorkflowId,
  function (input: UpdateColorSwatchStepInput) {
    const color = updateColorSwatchStep(input)

    emitEventStep({
      eventName: ICA_CATALOG_UPDATED_EVENT,
      data: { source: "color-swatch", action: "updated" },
    })

    return new WorkflowResponse({ color })
  }
)

export default updateColorSwatchWorkflow
