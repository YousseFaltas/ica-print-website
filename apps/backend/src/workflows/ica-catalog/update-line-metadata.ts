import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"

type MetadataUpdate = {
  id: string
  metadata: Record<string, unknown>
}

type UpdateCartLineMetadataInput = {
  updates: MetadataUpdate[]
}

type UpdateOrderLineMetadataInput = {
  updates: MetadataUpdate[]
}

export const updateCartLineMetadataStep = createStep(
  "update-cart-line-metadata",
  async (input: UpdateCartLineMetadataInput, { container }) => {
    if (!input.updates.length) {
      return new StepResponse([], [])
    }

    const cartService = container.resolve(Modules.CART)
    const previous = await cartService.listLineItems(
      { id: input.updates.map((update) => update.id) },
      { select: ["id", "metadata"] }
    )

    await cartService.updateLineItems(
      input.updates.map((update) => ({
        id: update.id,
        metadata: update.metadata,
      }))
    )

    return new StepResponse(
      input.updates.map((update) => update.id),
      previous.map((item) => ({
        id: item.id,
        metadata: (item.metadata ?? {}) as Record<string, unknown>,
      }))
    )
  },
  async (previous, { container }) => {
    if (!previous?.length) {
      return
    }
    const cartService = container.resolve(Modules.CART)
    await cartService.updateLineItems(
      previous.map((item) => ({ id: item.id, metadata: item.metadata }))
    )
  }
)

export const updateOrderLineMetadataStep = createStep(
  "update-order-line-metadata",
  async (input: UpdateOrderLineMetadataInput, { container }) => {
    if (!input.updates.length) {
      return new StepResponse([], [])
    }

    const orderService = container.resolve(Modules.ORDER)
    const previous = await orderService.listOrderLineItems(
      { id: input.updates.map((update) => update.id) },
      { select: ["id", "metadata"] }
    )

    for (const update of input.updates) {
      await orderService.updateOrderLineItems(update.id, {
        metadata: update.metadata,
      })
    }

    return new StepResponse(
      input.updates.map((update) => update.id),
      previous.map((item) => ({
        id: item.id,
        metadata: (item.metadata ?? {}) as Record<string, unknown>,
      }))
    )
  },
  async (previous, { container }) => {
    if (!previous?.length) {
      return
    }
    const orderService = container.resolve(Modules.ORDER)
    for (const item of previous) {
      await orderService.updateOrderLineItems(item.id, {
        metadata: item.metadata,
      })
    }
  }
)

export const updateCartLineMetadataWorkflow = createWorkflow(
  "update-cart-line-metadata",
  function (input: UpdateCartLineMetadataInput) {
    const result = updateCartLineMetadataStep(input)
    return new WorkflowResponse(result)
  }
)

export const updateOrderLineMetadataWorkflow = createWorkflow(
  "update-order-line-metadata",
  function (input: UpdateOrderLineMetadataInput) {
    const result = updateOrderLineMetadataStep(input)
    return new WorkflowResponse(result)
  }
)
