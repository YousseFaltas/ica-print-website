import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { recordOrderManufacturingRevisionsWorkflow } from "../workflows/ica-manufacturing/record-order-manufacturing-revisions"

export default async function icaOrderManufacturingHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    await recordOrderManufacturingRevisionsWorkflow(container).run({
      input: { order_id: event.data.id, use_order_time: true },
    })
  } catch (error) {
    logger.error(
      `Could not save manufacturing revisions for order ${event.data.id}: ${
        error instanceof Error ? error.message : String(error)
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
