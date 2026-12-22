import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createSalesChannelsWorkflow,
  createStoresWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import setupEgyptStore from "../../src/scripts/setup-egypt-store"
import seedIcaReferenceFixtures from "../../src/scripts/seed-ica-reference-fixtures"
import { ICA_CATALOG_MODULE } from "../../src/modules/ica-catalog"
import IcaCatalogModuleService from "../../src/modules/ica-catalog/service"

jest.setTimeout(180 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Phase 7 checkout validation", () => {
      let publishableKey: string
      let regionId: string
      let shippingOptionId: string
      let salesChannelId: string
      let goldVariantId: string
      let arcticVariantId: string

      const headers = () => ({ "x-publishable-api-key": publishableKey })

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
                title: "Test Publishable Key",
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

        const { data: regions } = await query.graph({
          entity: "region",
          fields: ["id", "currency_code", "countries.iso_2"],
        })
        regionId = (
          regions as unknown as Array<{
            id: string
            countries?: Array<{ iso_2?: string }>
          }>
        ).find((region) =>
          region.countries?.some((country) => country.iso_2 === "eg")
        )!.id

        const fulfillmentService = container.resolve(Modules.FULFILLMENT)
        const shippingOptions = await fulfillmentService.listShippingOptions()
        shippingOptionId = shippingOptions.find(
          (option) => option.name === "Shipping arranged upon confirmation"
        )!.id

        const { data: products } = await query.graph({
          entity: "product",
          fields: ["id", "variants.id", "variants.sku"],
          filters: { handle: "dev-ica-organizer" },
        })
        const variants = products[0].variants as Array<{
          id: string
          sku: string
        }>
        goldVariantId = variants.find(
          (v) => v.sku === "ICA-DEV-ORG-MIDNIGHT-GOLD"
        )!.id
        arcticVariantId = variants.find(
          (v) => v.sku === "ICA-DEV-ORG-ARCTIC"
        )!.id
      })

      const createCart = async (email: string) => {
        const response = await api.post(
          "/store/carts",
          {
            region_id: regionId,
            sales_channel_id: salesChannelId,
            email,
            shipping_address: {
              first_name: "Test",
              last_name: "Buyer",
              address_1: "12 Nile St",
              city: "Cairo",
              country_code: "eg",
              phone: "+201000000000",
            },
            billing_address: {
              first_name: "Test",
              last_name: "Buyer",
              address_1: "12 Nile St",
              city: "Cairo",
              country_code: "eg",
            },
          },
          { headers: headers() }
        )
        return response.data.cart.id as string
      }

      const addItem = async (cartId: string, variantId: string) =>
        api.post(
          `/store/carts/${cartId}/line-items`,
          { variant_id: variantId, quantity: 1 },
          { headers: headers(), validateStatus: () => true }
        )

      const prepareCheckout = async (cartId: string) => {
        await api.post(
          `/store/carts/${cartId}/shipping-methods`,
          { option_id: shippingOptionId },
          { headers: headers() }
        )
        const collection = await api.post(
          "/store/payment-collections",
          { cart_id: cartId },
          { headers: headers() }
        )
        await api.post(
          `/store/payment-collections/${collection.data.payment_collection.id}/payment-sessions`,
          { provider_id: "pp_system_default" },
          { headers: headers() }
        )
      }

      const complete = async (cartId: string) =>
        api.post(
          `/store/carts/${cartId}/complete`,
          {},
          { headers: headers(), validateStatus: () => true }
        )

      it("lets only one of two buyers purchase the last ready-to-ship unit", async () => {
        const firstCart = await createCart("first-buyer@example.com")
        const secondCart = await createCart("second-buyer@example.com")

        expect((await addItem(firstCart, arcticVariantId)).status).toBe(200)
        expect((await addItem(secondCart, arcticVariantId)).status).toBe(200)

        await prepareCheckout(firstCart)
        await prepareCheckout(secondCart)

        const results = await Promise.all([
          complete(firstCart),
          complete(secondCart),
        ])

        const succeeded = results.filter(
          (result) => result.status === 200 && result.data.type === "order"
        )
        const rejected = results.filter((result) => result.status >= 400)

        expect(succeeded).toHaveLength(1)
        expect(rejected).toHaveLength(1)
        expect(succeeded[0].data.order.items).toHaveLength(1)
        expect(succeeded[0].data.order.items[0].variant_sku).toBe(
          "ICA-DEV-ORG-ARCTIC"
        )

        const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
        const { data: orders } = await query.graph({
          entity: "order",
          fields: ["id", "items.variant_id"],
        })
        const arcticOrders = orders.filter((order) =>
          (order.items ?? []).some(
            (item) => item?.variant_id === arcticVariantId
          )
        )
        expect(arcticOrders).toHaveLength(1)
      })

      it("rejects checkout when a combination is paused after it was added to the cart", async () => {
        const cartId = await createCart("pause-buyer@example.com")
        expect((await addItem(cartId, goldVariantId)).status).toBe(200)
        await prepareCheckout(cartId)

        const reviewBefore = await api.get(
          `/store/ica-catalog/carts/${cartId}/review`,
          { headers: headers() }
        )
        expect(reviewBefore.data.has_issues).toBe(false)

        const service =
          getContainer().resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
        const [config] = await service.listIcaVariantPrintConfigs({
          variant_id: goldVariantId,
        })
        await service.updateIcaVariantPrintConfigs({
          id: config.id,
          is_paused: true,
        })

        const reviewAfter = await api.get(
          `/store/ica-catalog/carts/${cartId}/review`,
          { headers: headers() }
        )
        expect(reviewAfter.data.has_issues).toBe(true)
        expect(reviewAfter.data.lines[0].issues).toContain("paused")

        const response = await complete(cartId)
        expect(response.status).toBeGreaterThanOrEqual(400)
        expect(response.data.type).not.toBe("order")
        expect(String(response.data.message)).toMatch(/paused|unavailable/i)
      })
    })
  },
})
