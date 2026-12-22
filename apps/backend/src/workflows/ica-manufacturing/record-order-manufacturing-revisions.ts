import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { recordOrderManufacturingRevisions } from "../../lib/ica-order-manufacturing"
import { ICA_MANUFACTURING_MODULE } from "../../modules/ica-manufacturing"
import IcaManufacturingModuleService from "../../modules/ica-manufacturing/service"

type RecordOrderManufacturingRevisionsInput = {
  order_id: string
  use_order_time?: boolean
}

export const recordOrderManufacturingRevisionsStep = createStep(
  "record-order-manufacturing-revisions",
  async (input: RecordOrderManufacturingRevisionsInput, { container }) => {
    const created = await recordOrderManufacturingRevisions(
      container,
      input.order_id,
      { useOrderTime: input.use_order_time }
    )
    return new StepResponse(
      created,
      created.map((link: { id: string }) => link.id)
    )
  },
  async (createdIds, { container }) => {
    if (!createdIds?.length) {
      return
    }
    const service = container.resolve<IcaManufacturingModuleService>(
      ICA_MANUFACTURING_MODULE
    )
    await service.deleteIcaOrderManufacturingRevisions(createdIds)
  }
)

export const recordOrderManufacturingRevisionsWorkflow = createWorkflow(
  "record-order-manufacturing-revisions",
  function (input: RecordOrderManufacturingRevisionsInput) {
    const links = recordOrderManufacturingRevisionsStep(input)
    return new WorkflowResponse(links)
  }
)
