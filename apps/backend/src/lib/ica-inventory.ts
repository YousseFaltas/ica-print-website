import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type InventoryLocationLevelRow = {
  location_id?: string | null
  stocked_quantity?: number | string | null
  reserved_quantity?: number | string | null
}

type VariantInventoryQueryRow = {
  id: string
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_items?: Array<{
    required_quantity?: number | null
    inventory?: {
      location_levels?: InventoryLocationLevelRow[] | null
    } | null
  }> | null
}

export async function getAvailableStockByVariantId(
  container: MedusaContainer,
  variantIds: string[],
  salesChannelId?: string | null
): Promise<Map<string, number>> {
  const uniqueIds = Array.from(new Set(variantIds.filter(Boolean)))
  const stockMap = new Map<string, number>()

  if (uniqueIds.length === 0) {
    return stockMap
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  let allowedLocationIds: Set<string> | null = null
  if (salesChannelId) {
    const { data: channels } = await query.graph({
      entity: "sales_channel",
      fields: ["id", "stock_locations.id"],
      filters: { id: salesChannelId },
    })

    const channelLocations = (
      channels[0] as
        | { stock_locations?: Array<{ id?: string | null }> | null }
        | undefined
    )?.stock_locations

    const ids = (channelLocations ?? [])
      .map((loc) => loc?.id)
      .filter((id): id is string => Boolean(id))

    if (ids.length > 0) {
      allowedLocationIds = new Set(ids)
    }
  }

  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: [
      "id",
      "manage_inventory",
      "allow_backorder",
      "inventory_items.required_quantity",
      "inventory_items.inventory.location_levels.location_id",
      "inventory_items.inventory.location_levels.stocked_quantity",
      "inventory_items.inventory.location_levels.reserved_quantity",
    ],
    filters: { id: uniqueIds },
  })

  for (const raw of variants as unknown as VariantInventoryQueryRow[]) {
    const items = raw.inventory_items ?? []
    if (items.length === 0) {
      stockMap.set(raw.id, 0)
      continue
    }

    let minItemUnits = Number.POSITIVE_INFINITY

    for (const linkRow of items) {
      const levels = linkRow.inventory?.location_levels ?? []
      const filteredLevels = allowedLocationIds
        ? levels.filter(
            (lvl) => lvl.location_id && allowedLocationIds!.has(lvl.location_id)
          )
        : levels

      let totalAvailable = 0
      for (const level of filteredLevels) {
        const stocked = Number(level.stocked_quantity ?? 0)
        const reserved = Number(level.reserved_quantity ?? 0)
        totalAvailable += Math.max(0, stocked - reserved)
      }

      const requiredQty = Math.max(1, Number(linkRow.required_quantity ?? 1))
      const unitsForItem = Math.floor(totalAvailable / requiredQty)
      minItemUnits = Math.min(minItemUnits, unitsForItem)
    }

    stockMap.set(
      raw.id,
      Number.isFinite(minItemUnits) ? Math.max(0, minItemUnits) : 0
    )
  }

  return stockMap
}
