import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  deleteColorSwatchStep,
  DeleteColorSwatchStepInput,
} from "./steps/color-swatch-steps"
import { ICA_CATALOG_UPDATED_EVENT } from "./events"

export const deleteColorSwatchWorkflowId = "delete-color-swatch"

export const deleteColorSwatchWorkflow = createWorkflow(
  deleteColorSwatchWorkflowId,
  function (input: DeleteColorSwatchStepInput) {
    const result = deleteColorSwatchStep(input)

    emitEventStep({
      eventName: ICA_CATALOG_UPDATED_EVENT,
      data: { source: "color-swatch", action: "deleted" },
    })

    return new WorkflowResponse(result)
  }
)

export default deleteColorSwatchWorkflow
