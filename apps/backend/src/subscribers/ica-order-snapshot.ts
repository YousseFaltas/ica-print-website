import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  loadVariantCatalogDetails,
  snapshotForLine,
} from "../lib/ica-cart-review"
import {
  ICA_PRINT_SNAPSHOT_KEY,
  readIcaPrintSnapshot,
} from "../lib/ica-print-snapshot"
import { updateOrderLineMetadataWorkflow } from "../workflows/ica-catalog/update-line-metadata"

type OrderItemRow = {
  id: string
  variant_id?: string | null
  quantity?: number | null
  unit_price?: unknown
  metadata?: Record<string, unknown> | null
  detail?: { quantity?: number | null } | null
}

export default async function icaOrderSnapshotHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  try {
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "region_id",
        "sales_channel_id",
        "items.id",
        "items.variant_id",
        "items.quantity",
        "items.detail.quantity",
        "items.unit_price",
        "items.metadata",
      ],
      filters: { id: event.data.id },
    })

    const order = data[0] as
      | {
          region_id?: string | null
          sales_channel_id?: string | null
          items?: OrderItemRow[] | null
        }
      | undefined

    const missing = (order?.items ?? []).filter(
      (item) => item.variant_id && !readIcaPrintSnapshot(item.metadata)
    )
    if (!order || !missing.length) {
      return
    }

    const details = await loadVariantCatalogDetails(
      container,
      missing.map((item) => item.variant_id as string),
      order.sales_channel_id,
      order.region_id
    )

    const updates = missing.flatMap((item) => {
      const variantDetails = details.get(item.variant_id as string)
      if (!variantDetails) {
        return []
      }
      const quantity = Number(item.quantity ?? item.detail?.quantity ?? 1)
      return [
        {
          id: item.id,
          metadata: {
            ...(item.metadata ?? {}),
            [ICA_PRINT_SNAPSHOT_KEY]: snapshotForLine(variantDetails, {
              quantity,
              unit_price: item.unit_price,
            }),
          },
        },
      ]
    })

    if (updates.length) {
      await updateOrderLineMetadataWorkflow(container).run({
        input: { updates },
      })
    }
  } catch (error) {
    logger.error(
      `Could not save ICA print snapshots for order ${event.data.id}: ${
        error instanceof Error ? error.message : String(error)
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
