import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  addShippingMethodToCartWorkflow,
  addToCartWorkflow,
  completeCartWorkflow,
  createApiKeysWorkflow,
  createCartWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  createProductsWorkflow,
  createSalesChannelsWorkflow,
  createStoresWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import setupEgyptStore from "../../src/scripts/setup-egypt-store"
import seedIcaReferenceFixtures from "../../src/scripts/seed-ica-reference-fixtures"
import { deleteColorSwatchWorkflow } from "../../src/workflows/ica-catalog/delete-color-swatch"
import { upsertVariantPrintConfigWorkflow } from "../../src/workflows/ica-catalog/upsert-variant-print-config"
import { ICA_CATALOG_MODULE } from "../../src/modules/ica-catalog"
import IcaCatalogModuleService from "../../src/modules/ica-catalog/service"

jest.setTimeout(120 * 1000)

async function expectRejectsWithMessage(
  promise: Promise<unknown>,
  pattern: RegExp
): Promise<void> {
  let caught: unknown
  try {
    await promise
  } catch (err) {
    caught = err
  }
  expect(caught).toBeDefined()
  const message =
    typeof caught === "object" && caught !== null && "message" in caught
      ? String((caught as { message: unknown }).message)
      : String(caught)
  expect(message).toMatch(pattern)
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Phase 2 ICA catalog API, validation, and availability", () => {
      let publishableKey: string
      let regionId: string
      let shippingOptionId: string
      let salesChannelId: string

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
          input: {
            id: apiKey.id,
            add: [salesChannelId],
          },
        })

        await setupEgyptStore({ container, args: [] })
        await seedIcaReferenceFixtures({ container, args: [] })

        const { data: regions } = await query.graph({
          entity: "region",
          fields: ["id", "currency_code", "countries.iso_2"],
        })
        const egypt = (
          regions as unknown as Array<{
            id: string
            countries?: Array<{ iso_2?: string }>
          }>
        ).find((r) => r.countries?.some((c) => c.iso_2 === "eg"))
        regionId = egypt!.id

        const fulfillmentService = container.resolve(Modules.FULFILLMENT)
        const shippingOptions = await fulfillmentService.listShippingOptions()
        shippingOptionId = shippingOptions[0].id
      })

      it("round-trips all 3 reference products and 5 variants via Store API", async () => {
        const colorsRes = await api.get("/store/ica-catalog/colors", {
          headers: { "x-publishable-api-key": publishableKey },
        })
        expect(colorsRes.status).toBe(200)
        expect(colorsRes.data.colors).toHaveLength(4)

        const orgRes = await api.get(
          "/store/ica-catalog/products/dev-ica-organizer",
          {
            headers: { "x-publishable-api-key": publishableKey },
          }
        )
        expect(orgRes.status).toBe(200)
        expect(orgRes.data.print_spec.dimensions_cm.formatted).toBe(
          "16 × 12 × 9.5 cm"
        )
        expect(orgRes.data.variants).toHaveLength(3)

        const midnightGold = orgRes.data.variants.find(
          (v: { combination_name: string }) =>
            v.combination_name === "Midnight Gold"
        )
        expect(midnightGold.regions).toHaveLength(3)
        expect(
          midnightGold.swatch_colors.map((c: { slug: string }) => c.slug)
        ).toEqual(["black", "gold"])
        expect(midnightGold.availability.purchasable).toBe(true)
        expect(midnightGold.availability.mode).toBe("made_to_order")

        const arctic = orgRes.data.variants.find(
          (v: { combination_name: string }) => v.combination_name === "Arctic"
        )
        expect(arctic.availability.mode).toBe("ready_to_ship")
        expect(arctic.availability.purchasable).toBe(true)
        expect(arctic.availability.available_stock).toBe(1)

        const monochrome = orgRes.data.variants.find(
          (v: { combination_name: string }) =>
            v.combination_name === "Monochrome"
        )
        expect(monochrome.availability.purchasable).toBe(false)
        expect(monochrome.availability.reason).toBe("paused")
      })

      it("rejects invalid colors, duplicate regions, inconsistent regions, and deleting referenced colors", async () => {
        const container = getContainer()
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const icaCatalogService =
          container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

        const [blackColor] = await icaCatalogService.listIcaColorSwatches({
          slug: "black",
        })

        await expectRejectsWithMessage(
          deleteColorSwatchWorkflow(container).run({
            input: { id: blackColor.id },
          }),
          /referenced/
        )

        const { data: orgProducts } = await query.graph({
          entity: "product",
          fields: ["id", "variants.id", "variants.sku"],
          filters: { handle: "dev-ica-organizer" },
        })
        const arcticVariant = (
          orgProducts[0].variants as Array<{ id: string; sku: string }>
        ).find((v) => v.sku === "ICA-DEV-ORG-ARCTIC")!

        await expectRejectsWithMessage(
          upsertVariantPrintConfigWorkflow(container).run({
            input: {
              variant_id: arcticVariant.id,
              combination_name: "Arctic",
              region_assignments: [
                { region_name: "Body", color_swatch_id: "icacol_invalid" },
              ],
            },
          }),
          /Invalid color_swatch_id/
        )

        await expectRejectsWithMessage(
          upsertVariantPrintConfigWorkflow(container).run({
            input: {
              variant_id: arcticVariant.id,
              combination_name: "Arctic",
              region_assignments: [
                { region_name: "Body", color_swatch_id: blackColor.id },
                { region_name: "body", color_swatch_id: blackColor.id },
              ],
            },
          }),
          /Duplicate region name/
        )

        await expectRejectsWithMessage(
          upsertVariantPrintConfigWorkflow(container).run({
            input: {
              variant_id: arcticVariant.id,
              combination_name: "Arctic",
              fulfillment_mode_override: "ready_to_ship",
              region_assignments: [
                { region_name: "Only Body", color_swatch_id: blackColor.id },
              ],
            },
          }),
          /Inconsistent region sets/
        )

        // Publishing a product with a Size option or missing print spec is rejected
        const { data: shippingProfiles } = await query.graph({
          entity: "shipping_profile",
          fields: ["id"],
        })
        const {
          result: [draftBadProduct],
        } = await createProductsWorkflow(container).run({
          input: {
            products: [
              {
                title: "Bad Apparel Item",
                handle: "dev-bad-size-item",
                status: ProductStatus.DRAFT,
                shipping_profile_id: shippingProfiles[0].id,
                sales_channels: [{ id: salesChannelId }],
                options: [{ title: "Size", values: ["M"] }],
                variants: [
                  {
                    title: "M",
                    sku: "BAD-SIZE-M",
                    options: { Size: "M" },
                    prices: [{ amount: 100, currency_code: "egp" }],
                  },
                ],
              },
            ],
          },
        })

        await expectRejectsWithMessage(
          updateProductsWorkflow(container).run({
            input: {
              products: [
                {
                  id: draftBadProduct.id,
                  status: ProductStatus.PUBLISHED,
                },
              ],
            },
          }),
          /physical print specifications/
        )
      })

      it("allows zero-stock made-to-order purchases and rejects paused and depleted stocked variants", async () => {
        const container = getContainer()
        const query = container.resolve(ContainerRegistrationKeys.QUERY)

        const { data: products } = await query.graph({
          entity: "product",
          fields: ["id", "handle", "variants.id", "variants.sku"],
          filters: {
            handle: ["dev-ica-panda", "dev-ica-organizer"],
          },
        })

        const allVariants = products.flatMap(
          (p) => (p.variants as Array<{ id: string; sku: string }>) ?? []
        )
        const pandaVariant = allVariants.find(
          (v) => v.sku === "ICA-DEV-PANDA-CLASSIC"
        )!
        const arcticVariant = allVariants.find(
          (v) => v.sku === "ICA-DEV-ORG-ARCTIC"
        )!
        const monochromeVariant = allVariants.find(
          (v) => v.sku === "ICA-DEV-ORG-MONOCHROME"
        )!

        const placeOrder = async (variantId: string, quantity: number) => {
          const { result: cart } = await createCartWorkflow(container).run({
            input: {
              region_id: regionId,
              sales_channel_id: salesChannelId,
              email: "buyer@example.com",
              shipping_address: {
                first_name: "Test",
                last_name: "Buyer",
                address_1: "12 Nile St",
                city: "Cairo",
                country_code: "eg",
                phone: "+201000000000",
              },
            },
          })

          await addToCartWorkflow(container).run({
            input: {
              cart_id: cart.id,
              items: [{ variant_id: variantId, quantity }],
            },
          })

          await addShippingMethodToCartWorkflow(container).run({
            input: {
              cart_id: cart.id,
              options: [{ id: shippingOptionId }],
            },
          })

          const { result: paymentCollection } =
            await createPaymentCollectionForCartWorkflow(container).run({
              input: { cart_id: cart.id },
            })

          await createPaymentSessionsWorkflow(container).run({
            input: {
              payment_collection_id: paymentCollection.id,
              provider_id: "pp_system_default",
            },
          })

          return await completeCartWorkflow(container).run({
            input: { id: cart.id },
          })
        }

        // 1. Zero-stock made-to-order Panda purchase succeeds
        const pandaOrder = await placeOrder(pandaVariant.id, 1)
        expect(pandaOrder.result.id).toBeDefined()

        // 2. Paused Monochrome variant is rejected
        await expectRejectsWithMessage(
          placeOrder(monochromeVariant.id, 1),
          /paused/
        )

        // 3. Requesting 2 units of Arctic (only 1 stocked) is rejected
        await expectRejectsWithMessage(
          placeOrder(arcticVariant.id, 2),
          /Only 1 unit/
        )

        // 4. First purchase of Arctic (qty 1) succeeds, depleting stock
        const firstArcticOrder = await placeOrder(arcticVariant.id, 1)
        expect(firstArcticOrder.result.id).toBeDefined()

        // 5. Second purchase of depleted Arctic is rejected
        await expectRejectsWithMessage(
          placeOrder(arcticVariant.id, 1),
          /out of stock/
        )
      })
    })
  },
})
