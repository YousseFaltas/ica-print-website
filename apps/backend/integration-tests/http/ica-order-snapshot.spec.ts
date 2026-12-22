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
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import setupEgyptStore from "../../src/scripts/setup-egypt-store"
import seedIcaReferenceFixtures from "../../src/scripts/seed-ica-reference-fixtures"
import { updateColorSwatchWorkflow } from "../../src/workflows/ica-catalog/update-color-swatch"
import { ICA_CATALOG_MODULE } from "../../src/modules/ica-catalog"
import IcaCatalogModuleService from "../../src/modules/ica-catalog/service"

jest.setTimeout(180 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Phase 6 order snapshots and checkout validation", () => {
      let publishableKey: string
      let regionId: string
      let shippingOptionId: string
      let salesChannelId: string
      let goldVariantId: string
      let arcticVariantId: string
      let monochromeVariantId: string
      let goldColorId: string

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
        goldVariantId = variants.find((v) => v.sku === "ICA-DEV-ORG-MIDNIGHT-GOLD")!.id
        arcticVariantId = variants.find(
          (v) => v.sku === "ICA-DEV-ORG-ARCTIC"
        )!.id
        monochromeVariantId = variants.find(
          (v) => v.sku === "ICA-DEV-ORG-MONOCHROME"
        )!.id

        const icaCatalogService =
          container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
        const [gold] = await icaCatalogService.listIcaColorSwatches({
          slug: "gold",
        })
        goldColorId = gold.id
      })

      const createCart = async (phone: string | null = "+201000000000") => {
        const response = await api.post(
          "/store/carts",
          {
            region_id: regionId,
            sales_channel_id: salesChannelId,
            email: "buyer@example.com",
            shipping_address: {
              first_name: "Test",
              last_name: "Buyer",
              address_1: "12 Nile St",
              city: "Cairo",
              country_code: "eg",
              ...(phone ? { phone } : {}),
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

      const addItem = async (
        cartId: string,
        variantId: string,
        quantity = 1,
        metadata?: Record<string, unknown>
      ) =>
        api.post(
          `/store/carts/${cartId}/line-items`,
          { variant_id: variantId, quantity, ...(metadata ? { metadata } : {}) },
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

      const goldNames = (order: {
        items: Array<{ metadata?: Record<string, unknown> | null }>
      }) =>
        order.items.flatMap((item) => {
          const snapshot = item.metadata?.ica_print_snapshot as
            | { regions: Array<{ color: { id: string; name: string } }> }
            | undefined
          return (snapshot?.regions ?? [])
            .filter((region) => region.color.id === goldColorId)
            .map((region) => region.color.name)
        })

      it("stores immutable snapshots for both organizer lines and keeps them after Gold is renamed", async () => {
        const cartId = await createCart()
        await addItem(cartId, goldVariantId, 1, {
          ica_print_snapshot: {
            variant_id: "forged",
            combination_name: "Forged",
            regions: [],
          },
        })
        await addItem(cartId, arcticVariantId)
        await prepareCheckout(cartId)

        const cart = await api.get(`/store/carts/${cartId}`, {
          headers: headers(),
        })
        expect(cart.data.cart.items).toHaveLength(2)
        for (const item of cart.data.cart.items) {
          expect(item.metadata.ica_quoted_unit_price).toBe(item.unit_price)
        }

        const completed = await complete(cartId)
        expect(completed.status).toBe(200)
        expect(completed.data.type).toBe("order")
        const order = completed.data.order
        expect(order.items).toHaveLength(2)
        expect(order.total).toBe(850)
        expect(order.shipping_total).toBe(0)
        expect(order.currency_code).toBe("egp")

        const snapshots = order.items.map(
          (item: { metadata: Record<string, any> }) =>
            item.metadata.ica_print_snapshot
        )
        expect(
          snapshots
            .map((snapshot: { combination_name: string }) => snapshot.combination_name)
            .sort()
        ).toEqual(["Arctic", "Midnight Gold"])
        const goldSnapshot = snapshots.find(
          (snapshot: { combination_name: string }) =>
            snapshot.combination_name === "Midnight Gold"
        )
        expect(goldSnapshot.variant_id).toBe(goldVariantId)
        expect(goldSnapshot.sku).toBe("ICA-DEV-ORG-MIDNIGHT-GOLD")
        expect(goldSnapshot.regions).toHaveLength(3)
        expect(goldSnapshot.unit_price).toBe(450)
        expect(goldNames(order)).toContain("Gold")

        await updateColorSwatchWorkflow(getContainer()).run({
          input: { id: goldColorId, name: "Renamed Gold" },
        })

        const stored = await api.get(`/store/orders/${order.id}`, {
          headers: headers(),
          params: { fields: "*items,*items.metadata" },
        })
        expect(goldNames(stored.data.order)).toEqual(
          goldNames(order)
        )
        expect(goldNames(stored.data.order)).not.toContain("Renamed Gold")

        await updateColorSwatchWorkflow(getContainer()).run({
          input: { id: goldColorId, name: "Gold" },
        })

        const secondCart = await createCart()
        const secondAdd = await addItem(secondCart, arcticVariantId)
        expect(secondAdd.status).toBeGreaterThanOrEqual(400)
      })

      it("rejects checkout without a phone number", async () => {
        const cartId = await createCart(null)
        await addItem(cartId, goldVariantId)
        await prepareCheckout(cartId)
        const response = await complete(cartId)
        expect(response.status).toBe(400)
        expect(response.data.message).toMatch(/phone/i)
      })

      it("rejects a paused combination at checkout", async () => {
        const cartId = await createCart()
        const added = await addItem(cartId, monochromeVariantId)
        expect(added.status).toBeGreaterThanOrEqual(400)
      })

      it("reports a price change and requires the customer to accept it", async () => {
        const container = getContainer()
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const cartId = await createCart()
        await addItem(cartId, goldVariantId)

        const { data: products } = await query.graph({
          entity: "product",
          fields: ["id"],
          filters: { handle: "dev-ica-organizer" },
        })
        await updateProductVariantsWorkflow(container).run({
          input: {
            product_variants: [
              {
                id: goldVariantId,
                prices: [{ amount: 470, currency_code: "egp" }],
              },
            ],
            product_id: products[0].id,
          } as any,
        })

        const review = await api.get(
          `/store/ica-catalog/carts/${cartId}/review`,
          { headers: headers() }
        )
        expect(review.data.lines[0].issues).toContain("price_changed")
        expect(review.data.lines[0].quoted_unit_price).toBe(450)
        expect(review.data.lines[0].current_unit_price).toBe(470)
        expect(review.data.has_issues).toBe(true)

        await prepareCheckout(cartId)
        const rejected = await complete(cartId)
        expect(rejected.status).toBe(400)
        expect(rejected.data.message).toMatch(/price changed/i)

        const accepted = await api.post(
          `/store/ica-catalog/carts/${cartId}/accept-prices`,
          {},
          { headers: headers() }
        )
        expect(accepted.data.has_issues).toBe(false)

        const completed = await complete(cartId)
        expect(completed.status).toBe(200)
        expect(
          completed.data.order.items[0].metadata.ica_print_snapshot.unit_price
        ).toBe(470)
      })

      it("summarizes preparation for a mixed cart", async () => {
        const cartId = await createCart()
        await addItem(cartId, goldVariantId)
        await addItem(cartId, arcticVariantId)
        const review = await api.get(
          `/store/ica-catalog/carts/${cartId}/review`,
          { headers: headers() }
        )
        expect(review.data.preparation.mixed).toBe(true)
        expect(review.data.preparation.prep_max_days).toBe(3)
        const arctic = review.data.lines.find(
          (line: { variant_id: string }) => line.variant_id === arcticVariantId
        )
        expect(arctic.quantity_limit).toBe(1)
      })
    })
  },
})
