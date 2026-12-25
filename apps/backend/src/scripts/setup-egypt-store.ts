/**
 * Idempotent Egypt-only / EGP-only / Cash on Delivery (COD) store setup for ICA Prints.
 *
 * Configures:
 * - Store currency: EGP ONLY (default and sole supported currency)
 * - Region: Egypt (`eg`) ONLY with EGP pricing and Cash on Delivery (`pp_system_default`) ONLY
 * - Removes any non-Egypt regions (e.g. starter Europe region)
 * - Removes leftover starter shipping, the European warehouse, and non-Egypt tax regions
 * - Egypt tax region (`tp_system`)
 * - Egypt stock location + fulfillment set + single 0 EGP shipping option
 *   ("Shipping arranged upon confirmation")
 *
 * Leaves product categories and products untouched.
 *
 * Run with:
 *   cd apps/backend && pnpm exec medusa exec ./src/scripts/setup-egypt-store.ts
 */
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  createRegionsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  deleteRegionsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import { removeStarterShippingLeftovers } from "../lib/ica-starter-leftovers"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"

const EGYPT_REGION_NAME = "Egypt"
const EGYPT_STOCK_LOCATION_NAME = "ICA Prints Egypt Workshop"
const EGYPT_FULFILLMENT_SET_NAME = "Egypt Direct Delivery"
const EGYPT_SHIPPING_OPTION_NAME = "Shipping arranged upon confirmation"

export default async function setupEgyptStore({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const fulfillmentService = container.resolve(Modules.FULFILLMENT)

  // 1. Ensure store supports EGP as default currency
  const { data: stores } = await query.graph({
    entity: "store",
    fields: [
      "id",
      "name",
      "default_sales_channel_id",
      "supported_currencies.currency_code",
      "supported_currencies.is_default",
    ],
  })

  const store = stores[0] as
    | {
        id: string
        name?: string
        default_sales_channel_id?: string | null
        supported_currencies?: Array<{
          currency_code: string
          is_default?: boolean
        }>
      }
    | undefined

  if (!store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "No store found. Run `medusa db:migrate` first."
    )
  }

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        name: store.name === "Default Store" ? "ICA Prints" : store.name,
        supported_currencies: [{ currency_code: "egp", is_default: true }],
      },
    },
  })
  logger.info("Configured store currencies to EGP only.")

  // 2. Ensure Egypt region exists with EGP + Cash on Delivery (pp_system_default) only,
  // and remove any non-Egypt regions.
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2"],
  })

  const typedRegions = regions as unknown as Array<{
    id: string
    name: string
    currency_code: string
    countries?: Array<{ iso_2?: string | null }> | null
  }>

  let egyptRegion = typedRegions.find((r) =>
    (r.countries ?? []).some((c) => c.iso_2?.toLowerCase() === "eg")
  )

  const nonEgyptRegionIds = typedRegions
    .filter((r) => r.id !== egyptRegion?.id)
    .map((r) => r.id)

  if (nonEgyptRegionIds.length > 0) {
    await deleteRegionsWorkflow(container).run({
      input: { ids: nonEgyptRegionIds },
    })
    logger.info(
      `Removed ${nonEgyptRegionIds.length} non-Egypt region(s) so Egypt is the only region.`
    )
  }

  if (!egyptRegion) {
    const { result } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: EGYPT_REGION_NAME,
            currency_code: "egp",
            countries: ["eg"],
            payment_providers: ["pp_system_default"],
            metadata: DEFAULT_REGION_STORE_POLICIES,
          },
        ],
      },
    })
    egyptRegion = {
      id: result[0].id,
      name: result[0].name,
      currency_code: result[0].currency_code,
    }
    logger.info(`Created Egypt region (${egyptRegion.id}) with EGP and COD only.`)
  } else {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: egyptRegion.id },
        update: {
          name: EGYPT_REGION_NAME,
          currency_code: "egp",
          countries: ["eg"],
          payment_providers: ["pp_system_default"],
        },
      },
    })
    logger.info(
      `Verified Egypt region (${egyptRegion.id}) uses EGP and COD (pp_system_default) only.`
    )
  }

  // 3. Ensure Egypt tax region exists
  const { data: taxRegions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
    filters: { country_code: "eg" },
  })

  if (!taxRegions.length) {
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: "eg", provider_id: "tp_system" }],
    })
    logger.info("Created Egypt tax region.")
  }

  // 4. Resolve default sales channel & shipping profile
  const { data: salesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  })
  const defaultSalesChannelId =
    store.default_sales_channel_id ?? salesChannels[0]?.id

  if (!defaultSalesChannelId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "No sales channel found. Run `medusa db:migrate` first."
    )
  }

  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  let shippingProfileId = shippingProfiles[0]?.id

  if (!shippingProfileId) {
    const {
      result: [createdProfile],
    } = await createShippingProfilesWorkflow(container).run({
      input: {
        data: [
          {
            name: "Default Shipping Profile",
            type: "default",
          },
        ],
      },
    })
    shippingProfileId = createdProfile.id
    logger.info(`Created Default Shipping Profile (${shippingProfileId}).`)
  }

  // 5. Ensure Egypt stock location exists & is linked to sales channel and manual fulfillment
  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "address.country_code"],
  })

  let egyptLocation = (
    stockLocations as unknown as Array<{
      id: string
      name: string
      address?: { country_code?: string | null } | null
    }>
  ).find(
    (loc) =>
      loc.name === EGYPT_STOCK_LOCATION_NAME ||
      loc.address?.country_code?.toLowerCase() === "eg"
  )

  if (!egyptLocation) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: {
        locations: [
          {
            name: EGYPT_STOCK_LOCATION_NAME,
            address: {
              city: "Cairo",
              country_code: "EG",
              address_1: "",
            },
          },
        ],
      },
    })
    egyptLocation = { id: result[0].id, name: result[0].name }

    await link.create({
      [Modules.STOCK_LOCATION]: {
        stock_location_id: egyptLocation.id,
      },
      [Modules.FULFILLMENT]: {
        fulfillment_provider_id: "manual_manual",
      },
    })

    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: {
        id: egyptLocation.id,
        add: [defaultSalesChannelId],
      },
    })
    logger.info(`Created Egypt stock location (${egyptLocation.id}).`)
  } else {
    logger.info(`Egypt stock location already exists (${egyptLocation.id}).`)
  }

  // 6. Ensure Egypt fulfillment set + 0 EGP "Shipping arranged upon confirmation" option exist
  const existingSets = await fulfillmentService.listFulfillmentSets(
    { name: EGYPT_FULFILLMENT_SET_NAME },
    { relations: ["service_zones"] }
  )

  let fulfillmentSet = existingSets[0]
  if (!fulfillmentSet) {
    fulfillmentSet = await fulfillmentService.createFulfillmentSets({
      name: EGYPT_FULFILLMENT_SET_NAME,
      type: "shipping",
      service_zones: [
        {
          name: "Egypt",
          geo_zones: [{ country_code: "eg", type: "country" }],
        },
      ],
    })

    await link.create({
      [Modules.STOCK_LOCATION]: {
        stock_location_id: egyptLocation.id,
      },
      [Modules.FULFILLMENT]: {
        fulfillment_set_id: fulfillmentSet.id,
      },
    })
    logger.info(`Created Egypt fulfillment set (${fulfillmentSet.id}).`)
  }

  const serviceZoneId = fulfillmentSet.service_zones?.[0]?.id
  if (!serviceZoneId) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Egypt fulfillment set is missing a service zone."
    )
  }

  const existingShippingOptions = await fulfillmentService.listShippingOptions({
    service_zone: { id: serviceZoneId },
  })

  if (
    !existingShippingOptions.some(
      (opt) => opt.name === EGYPT_SHIPPING_OPTION_NAME
    )
  ) {
    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: EGYPT_SHIPPING_OPTION_NAME,
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: serviceZoneId,
          shipping_profile_id: shippingProfileId,
          type: {
            label: "Direct Arrangement",
            description:
              "We will contact you by phone or WhatsApp to confirm shipping cost and delivery.",
            code: "arranged-after-confirmation",
          },
          prices: [
            {
              currency_code: "egp",
              amount: 0,
            },
            {
              region_id: egyptRegion.id,
              amount: 0,
            },
          ],
          rules: [
            {
              attribute: "enabled_in_store",
              value: "true",
              operator: "eq",
            },
            {
              attribute: "is_return",
              value: "false",
              operator: "eq",
            },
          ],
        },
      ],
    })
    logger.info(
      `Created 0 EGP shipping option '${EGYPT_SHIPPING_OPTION_NAME}'.`
    )
  } else {
    logger.info(
      `Shipping option '${EGYPT_SHIPPING_OPTION_NAME}' already exists.`
    )
  }

  await removeStarterShippingLeftovers(container)

  logger.info(
    "Egypt store setup complete. Categories and products remain untouched."
  )
}
