import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  createColorSwatchStep,
  CreateColorSwatchStepInput,
} from "./steps/color-swatch-steps"
import { ICA_CATALOG_UPDATED_EVENT } from "./events"

export const createColorSwatchWorkflowId = "create-color-swatch"

export const createColorSwatchWorkflow = createWorkflow(
  createColorSwatchWorkflowId,
  function (input: CreateColorSwatchStepInput) {
    const color = createColorSwatchStep(input)

    emitEventStep({
      eventName: ICA_CATALOG_UPDATED_EVENT,
      data: { source: "color-swatch", action: "created" },
    })

    return new WorkflowResponse({ color })
  }
)

export default createColorSwatchWorkflow
