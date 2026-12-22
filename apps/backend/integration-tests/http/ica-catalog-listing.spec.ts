import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createSalesChannelsWorkflow,
  createStoresWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { ProductStatus } from "@medusajs/framework/utils"
import setupEgyptStore from "../../src/scripts/setup-egypt-store"
import seedIcaReferenceFixtures from "../../src/scripts/seed-ica-reference-fixtures"

jest.setTimeout(120 * 1000)

type ListingResponse = {
  products: Array<{
    id: string
    title: string
    handle: string | null
    combinations: Array<{ variant_id: string; combination_name: string }>
    availability: { status: string; quick_add_variant_id: string | null }
    price: { min_price: number | null; show_from: boolean }
  }>
  count: number
  limit: number
  offset: number
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Phase 5 ICA catalog listing endpoint", () => {
      let publishableKey: string
      let salesChannelId: string

      const list = async (query = ""): Promise<ListingResponse> => {
        const response = await api.get(
          `/store/ica-catalog/products${query ? `?${query}` : ""}`,
          { headers: { "x-publishable-api-key": publishableKey } }
        )
        expect(response.status).toBe(200)
        return response.data
      }

      const titles = async (query = "") =>
        (await list(query)).products.map((product) => product.title).sort()

      beforeEach(async () => {
        const container = getContainer()
        const query = container.resolve(ContainerRegistrationKeys.QUERY)

        const { data: existingStores } = await query.graph({
          entity: "store",
          fields: ["id", "default_sales_channel_id"],
        })

        let storeDefaultChannelId = (
          existingStores[0] as
            | { id: string; default_sales_channel_id?: string | null }
            | undefined
        )?.default_sales_channel_id

        if (!storeDefaultChannelId) {
          const {
            result: [createdChannel],
          } = await createSalesChannelsWorkflow(container).run({
            input: {
              salesChannelsData: [{ name: "Test Storefront Channel" }],
            },
          })
          storeDefaultChannelId = createdChannel.id
        }
        salesChannelId = storeDefaultChannelId

        if (!existingStores.length) {
          await createStoresWorkflow(container).run({
            input: {
              stores: [
                {
                  name: "ICA Prints Test",
                  supported_currencies: [
                    { currency_code: "egp", is_default: true },
                  ],
                  default_sales_channel_id: salesChannelId,
                },
              ],
            },
          })
        }

        const {
          result: [apiKey],
        } = await createApiKeysWorkflow(container).run({
          input: {
            api_keys: [
              {
                title: "Listing Publishable Key",
                type: "publishable",
                created_by: "",
              },
            ],
          },
        })
        publishableKey = apiKey.token

        await linkSalesChannelsToApiKeyWorkflow(container).run({
          input: { id: apiKey.id, add: [salesChannelId] },
        })

        await setupEgyptStore({ container, args: [] })
        await seedIcaReferenceFixtures({ container, args: [] })
      })

      it("lists only published ICA products with EGP prices, swatches, and availability", async () => {
        const result = await list()
        expect(result.products.map((product) => product.title).sort()).toEqual([
          "Organizer",
          "Panda",
          "Vase",
        ])

        const organizer = result.products.find(
          (product) => product.title === "Organizer"
        )!
        expect(organizer.price).toMatchObject({
          min_price: 400,
          show_from: true,
        })
        expect(organizer.availability.quick_add_variant_id).toBeNull()
        expect(organizer.combinations).toHaveLength(3)

        const vase = result.products.find((product) => product.title === "Vase")!
        expect(vase.availability.quick_add_variant_id).toBe(
          vase.combinations[0].variant_id
        )
      })

      it("applies the Phase 5 exit-test filters to the same purchasable variant", async () => {
        expect(await titles("color_family=black")).toEqual([
          "Organizer",
          "Panda",
        ])

        const blackReady = await titles(
          "color_family=black&availability=ready_to_ship"
        )
        expect(blackReady).not.toContain("Organizer")

        expect(
          await titles("color_family=blue&multicolor=true")
        ).toEqual(["Organizer"])
      })

      it("sorts and paginates distinct products while keeping filters", async () => {
        const ascending = await list("order=price_asc")
        expect(ascending.products.map((product) => product.title)).toEqual([
          "Vase",
          "Panda",
          "Organizer",
        ])

        const descending = await list("order=price_desc")
        expect(descending.products.map((product) => product.title)).toEqual([
          "Organizer",
          "Panda",
          "Vase",
        ])

        const first = await list("color_family=black&order=price_asc&limit=1&offset=0")
        const second = await list(
          "color_family=black&order=price_asc&limit=1&offset=1"
        )
        expect(first.count).toBe(2)
        expect(second.count).toBe(2)
        expect(first.products.map((product) => product.title)).toEqual(["Panda"])
        expect(second.products.map((product) => product.title)).toEqual([
          "Organizer",
        ])
      })

      it("filters by price range and search text", async () => {
        expect(await titles("min_price=300&max_price=360")).toEqual(["Panda"])
        expect(await titles("q=vase")).toEqual(["Vase"])
      })

      it("rejects invalid filter values", async () => {
        const response = await api
          .get("/store/ica-catalog/products?availability=unknown", {
            headers: { "x-publishable-api-key": publishableKey },
          })
          .catch((error) => error.response)
        expect(response.status).toBe(400)
      })

      it("excludes unpublished products and products outside the key's sales channels", async () => {
        const container = getContainer()
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const { data: products } = await query.graph({
          entity: "product",
          fields: ["id", "handle"],
          filters: { handle: ["dev-ica-vase", "dev-ica-panda"] },
        })
        const vase = products.find((product) => product.handle === "dev-ica-vase")!
        const panda = products.find(
          (product) => product.handle === "dev-ica-panda"
        )!

        await updateProductsWorkflow(container).run({
          input: {
            products: [{ id: vase.id, status: ProductStatus.DRAFT }],
          },
        })

        const {
          result: [otherChannel],
        } = await createSalesChannelsWorkflow(container).run({
          input: { salesChannelsData: [{ name: "Other Channel" }] },
        })
        await updateProductsWorkflow(container).run({
          input: {
            products: [
              { id: panda.id, sales_channels: [{ id: otherChannel.id }] },
            ],
          },
        })

        expect(await titles()).toEqual(["Organizer"])
      })

      it("removes a depleted ready-to-ship combination from matching filters", async () => {
        expect(
          await titles("color_family=blue&multicolor=true")
        ).toEqual(["Organizer"])
        expect(await titles("color_family=blue&availability=ready_to_ship")).toEqual(
          ["Organizer", "Vase"]
        )

        const container = getContainer()
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const { data: variants } = await query.graph({
          entity: "product_variant",
          fields: [
            "id",
            "sku",
            "inventory_items.inventory_item_id",
            "inventory_items.inventory.location_levels.id",
            "inventory_items.inventory.location_levels.inventory_item_id",
            "inventory_items.inventory.location_levels.location_id",
          ],
          filters: { sku: ["ICA-DEV-ORG-ARCTIC", "ICA-DEV-VASE-BLUE"] },
        })

        const updates = (
          variants as unknown as Array<{
            inventory_items?: Array<{
              inventory?: {
                location_levels?: Array<{
                  inventory_item_id: string
                  location_id: string
                }>
              }
            }>
          }>
        ).flatMap((variant) =>
          (variant.inventory_items ?? []).flatMap(
            (item) =>
              item.inventory?.location_levels?.map((level) => ({
                inventory_item_id: level.inventory_item_id,
                location_id: level.location_id,
                stocked_quantity: 0,
              })) ?? []
          )
        )
        expect(updates.length).toBeGreaterThan(0)

        await updateInventoryLevelsWorkflow(container).run({
          input: { updates },
        })

        expect(await titles("color_family=blue&multicolor=true")).toEqual([])
        expect(
          await titles("color_family=blue&availability=ready_to_ship")
        ).toEqual([])

        const unfiltered = await list()
        const vase = unfiltered.products.find(
          (product) => product.title === "Vase"
        )!
        expect(vase.availability.status).toBe("sold_out")
      })
    })
  },
})
