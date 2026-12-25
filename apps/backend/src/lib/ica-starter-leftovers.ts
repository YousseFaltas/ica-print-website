import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  deleteFulfillmentSetsWorkflow,
  deleteInventoryLevelsWorkflow,
  deleteReservationsWorkflow,
  deleteShippingOptionsWorkflow,
  deleteStockLocationsWorkflow,
  deleteTaxRegionsWorkflow,
} from "@medusajs/medusa/core-flows"

export const STARTER_SHIPPING_OPTION_NAMES = [
  "Standard Shipping",
  "Express Shipping",
] as const

export const STARTER_FULFILLMENT_SET_NAME = "European Warehouse delivery"
export const STARTER_STOCK_LOCATION_NAME = "European Warehouse"
export const EGYPT_SHIPPING_OPTION_NAME = "Shipping arranged upon confirmation"

type NamedRow = {
  id: string
  name?: string | null
}

type TaxRegionRow = {
  id: string
  country_code?: string | null
}

type InventoryLevelRow = {
  id: string
  location_id?: string | null
  inventory_item_id?: string | null
}

type ReservationRow = {
  id: string
  inventory_item_id?: string | null
}

export async function removeStarterShippingLeftovers(
  container: MedusaContainer
) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name"],
    pagination: { take: 500 },
  })

  const leftoverShippingIds = (shippingOptions as NamedRow[])
    .filter(
      (option) =>
        option.name !== EGYPT_SHIPPING_OPTION_NAME &&
        STARTER_SHIPPING_OPTION_NAMES.includes(
          option.name as (typeof STARTER_SHIPPING_OPTION_NAMES)[number]
        )
    )
    .map((option) => option.id)

  if (leftoverShippingIds.length) {
    await deleteShippingOptionsWorkflow(container).run({
      input: { ids: leftoverShippingIds },
    })
    logger.info(
      `Removed ${leftoverShippingIds.length} starter shipping option(s).`
    )
  }

  const { data: fulfillmentSets } = await query.graph({
    entity: "fulfillment_set",
    fields: ["id", "name"],
    pagination: { take: 500 },
  })

  const leftoverSetIds = (fulfillmentSets as NamedRow[])
    .filter((set) => set.name === STARTER_FULFILLMENT_SET_NAME)
    .map((set) => set.id)

  if (leftoverSetIds.length) {
    await deleteFulfillmentSetsWorkflow(container).run({
      input: { ids: leftoverSetIds },
    })
    logger.info(
      `Removed ${leftoverSetIds.length} starter fulfillment set(s).`
    )
  }

  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
    pagination: { take: 500 },
  })

  const leftoverLocations = (stockLocations as NamedRow[]).filter(
    (location) => location.name === STARTER_STOCK_LOCATION_NAME
  )

  for (const location of leftoverLocations) {
    const { data: inventoryLevels } = await query.graph({
      entity: "inventory_level",
      fields: ["id", "location_id", "inventory_item_id"],
      filters: { location_id: location.id },
      pagination: { take: 1000 },
    })

    const levels = inventoryLevels as InventoryLevelRow[]
    const inventoryItemIds = [
      ...new Set(
        levels
          .map((level) => level.inventory_item_id)
          .filter((id): id is string => Boolean(id))
      ),
    ]

    if (inventoryItemIds.length) {
      const { data: reservations } = await query.graph({
        entity: "reservation",
        fields: ["id", "inventory_item_id"],
        filters: { inventory_item_id: inventoryItemIds },
        pagination: { take: 1000 },
      })

      const reservationIds = (reservations as ReservationRow[]).map(
        (reservation) => reservation.id
      )

      if (reservationIds.length) {
        await deleteReservationsWorkflow(container).run({
          input: { ids: reservationIds },
        })
      }
    }

    if (levels.length) {
      await deleteInventoryLevelsWorkflow(container).run({
        input: {
          id: levels.map((level) => level.id),
          force: true,
        },
      })
    }

    await deleteStockLocationsWorkflow(container).run({
      input: { ids: [location.id] },
    })
    logger.info(`Removed starter stock location '${location.name}'.`)
  }

  const { data: taxRegions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
    pagination: { take: 500 },
  })

  const leftoverTaxRegionIds = (taxRegions as TaxRegionRow[])
    .filter((region) => region.country_code?.toLowerCase() !== "eg")
    .map((region) => region.id)

  if (leftoverTaxRegionIds.length) {
    await deleteTaxRegionsWorkflow(container).run({
      input: { ids: leftoverTaxRegionIds },
    })
    logger.info(
      `Removed ${leftoverTaxRegionIds.length} non-Egypt tax region(s).`
    )
  }
}
