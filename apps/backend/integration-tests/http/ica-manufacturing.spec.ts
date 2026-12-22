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
import { mkdtempSync, rmSync } from "fs"
import os from "os"
import path from "path"
import setupEgyptStore from "../../src/scripts/setup-egypt-store"
import seedIcaReferenceFixtures from "../../src/scripts/seed-ica-reference-fixtures"
import { ICA_MANUFACTURING_MODULE } from "../../src/modules/ica-manufacturing"
import IcaManufacturingModuleService from "../../src/modules/ica-manufacturing/service"

jest.setTimeout(180 * 1000)

const storageDir = mkdtempSync(path.join(os.tmpdir(), "ica-manufacturing-http-"))
process.env.ICA_MANUFACTURING_LOCAL_DIR = storageDir

function stl(label: string) {
  return [
    `solid ${label}`,
    "  facet normal 0 0 1",
    "    outer loop",
    "      vertex 0 0 0",
    "      vertex 1 0 0",
    "      vertex 0 1 0",
    "    endloop",
    "  endfacet",
    `endsolid ${label}`,
  ].join("\n")
}

const PRIVATE_FIELDS = [
  "stl_object_key",
  "stl_file_name",
  "total_production_cost_egp",
  "print_duration_minutes",
  "design_version",
  "manufacturing/",
  "private-production-note",
]

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Phase 8 private manufacturing tools", () => {
      let adminAuthHeader: string
      let publishableKey: string
      let regionId: string
      let shippingOptionId: string
      let salesChannelId: string
      let organizerId: string
      let goldVariantId: string
      let pandaVariantId: string

      const adminHeaders = () => ({ Authorization: adminAuthHeader })
      const storeHeaders = () => ({ "x-publishable-api-key": publishableKey })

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
          result: [apiKey, secretKey],
        } = await createApiKeysWorkflow(container).run({
          input: {
            api_keys: [
              {
                title: "Test Publishable Key",
                type: "publishable",
                created_by: "",
              },
              {
                title: "Test Admin Secret Key",
                type: "secret",
                created_by: "",
              },
            ],
          },
        })
        publishableKey = apiKey.token
        adminAuthHeader = `Basic ${Buffer.from(`${secretKey.token}:`).toString(
          "base64"
        )}`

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
          fields: ["id", "handle", "variants.id", "variants.sku"],
          filters: { handle: ["dev-ica-organizer", "dev-ica-panda"] },
        })
        const organizer = products.find(
          (product) => product.handle === "dev-ica-organizer"
        )!
        organizerId = organizer.id
        goldVariantId = (
          organizer.variants as Array<{ id: string; sku: string }>
        ).find((variant) => variant.sku === "ICA-DEV-ORG-MIDNIGHT-GOLD")!.id
        const panda = products.find(
          (product) => product.handle === "dev-ica-panda"
        )!
        pandaVariantId = (panda.variants as Array<{ id: string }>)[0].id
      })

      afterAll(() => {
        rmSync(storageDir, { recursive: true, force: true })
      })

      const uploadRevision = async (
        productId: string,
        fields: Record<string, string>,
        content: string,
        fileName = "design.stl"
      ) => {
        const form = new FormData()
        for (const [key, value] of Object.entries(fields)) {
          form.append(key, value)
        }
        form.append(
          "file",
          new Blob([content], { type: "application/octet-stream" }),
          fileName
        )
        return api.post(
          `/admin/ica-manufacturing/products/${productId}/revisions`,
          form,
          { headers: adminHeaders(), validateStatus: () => true }
        )
      }

      const placeOrder = async (variantIds: string[]) => {
        const cart = await api.post(
          "/store/carts",
          {
            region_id: regionId,
            sales_channel_id: salesChannelId,
            email: "manufacturing-buyer@example.com",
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
          { headers: storeHeaders() }
        )
        const cartId = cart.data.cart.id as string
        for (const variantId of variantIds) {
          await api.post(
            `/store/carts/${cartId}/line-items`,
            { variant_id: variantId, quantity: 1 },
            { headers: storeHeaders() }
          )
        }
        await api.post(
          `/store/carts/${cartId}/shipping-methods`,
          { option_id: shippingOptionId },
          { headers: storeHeaders() }
        )
        const collection = await api.post(
          "/store/payment-collections",
          { cart_id: cartId },
          { headers: storeHeaders() }
        )
        await api.post(
          `/store/payment-collections/${collection.data.payment_collection.id}/payment-sessions`,
          { provider_id: "pp_system_default" },
          { headers: storeHeaders() }
        )
        const completed = await api.post(
          `/store/carts/${cartId}/complete`,
          {},
          { headers: storeHeaders() }
        )
        expect(completed.data.type).toBe("order")
        return completed.data.order as {
          id: string
          items: Array<{
            id: string
            variant_id: string
            metadata: Record<string, unknown>
          }>
        }
      }

      const waitForLinks = async (orderId: string, count: number) => {
        const service =
          getContainer().resolve<IcaManufacturingModuleService>(
            ICA_MANUFACTURING_MODULE
          )
        for (let attempt = 0; attempt < 40; attempt++) {
          const links = await service.listIcaOrderManufacturingRevisions({
            order_id: orderId,
          })
          if (links.length >= count) {
            return links
          }
          await new Promise((resolve) => setTimeout(resolve, 250))
        }
        return service.listIcaOrderManufacturingRevisions({
          order_id: orderId,
        })
      }

      it("lets an admin create and download revisions and rejects invalid uploads", async () => {
        const created = await uploadRevision(
          organizerId,
          {
            design_version: "v1",
            print_duration_minutes: "180",
            filaments: JSON.stringify([
              { name: "Black PLA", grams: 80, cost_egp: 20 },
              { name: "Gold PLA", grams: 15, cost_egp: 5.5 },
            ]),
            notes: "private-production-note",
          },
          stl("organizer-v1"),
          "organizer-v1.stl"
        )
        expect(created.status).toBe(201)
        expect(created.data.revision).toMatchObject({
          design_version: "v1",
          revision_number: 1,
          stl_file_name: "organizer-v1.stl",
          print_duration_minutes: 180,
          total_production_cost_egp: 25.5,
          is_current: true,
        })
        expect(created.data.revision.stl_object_key).toBeUndefined()

        const download = await api.get(
          `/admin/ica-manufacturing/revisions/${created.data.revision.id}/download`,
          {
            headers: adminHeaders(),
            responseType: "text",
            validateStatus: () => true,
          }
        )
        expect(download.status).toBe(200)
        expect(download.data).toBe(stl("organizer-v1"))
        expect(download.headers["content-disposition"]).toContain(
          "organizer-v1.stl"
        )

        const wrongExtension = await uploadRevision(
          organizerId,
          { design_version: "v2" },
          stl("organizer-v2"),
          "organizer-v2.obj"
        )
        expect(wrongExtension.status).toBe(400)

        const invalidContent = await uploadRevision(
          organizerId,
          { design_version: "v2" },
          "this is not a model"
        )
        expect(invalidContent.status).toBe(400)

        const clientKey = await uploadRevision(
          organizerId,
          {
            design_version: "v2",
            stl_object_key: "manufacturing/other/file.stl",
          },
          stl("organizer-v2")
        )
        expect(clientKey.status).toBe(400)

        const listing = await api.get(
          `/admin/ica-manufacturing/products/${organizerId}`,
          { headers: adminHeaders() }
        )
        expect(listing.data.product_default.revisions).toHaveLength(1)
      })

      it("links orders placed before revisions were recorded to the revision that existed at order time", async () => {
        const original = await uploadRevision(
          organizerId,
          { design_version: "v1" },
          stl("organizer-v1"),
          "organizer-v1.stl"
        )
        expect(original.status).toBe(201)

        const earlierOrder = await placeOrder([pandaVariantId])
        const order = await placeOrder([goldVariantId])

        const service =
          getContainer().resolve<IcaManufacturingModuleService>(
            ICA_MANUFACTURING_MODULE
          )
        const links = await waitForLinks(order.id, 1)
        await service.deleteIcaOrderManufacturingRevisions(
          links.map((link) => link.id)
        )

        await new Promise((resolve) => setTimeout(resolve, 50))
        const newer = await uploadRevision(
          organizerId,
          { design_version: "v2" },
          stl("organizer-v2"),
          "organizer-v2.stl"
        )
        expect(newer.status).toBe(201)

        const details = await api.get(
          `/admin/ica-manufacturing/orders/${order.id}`,
          { headers: adminHeaders() }
        )
        expect(details.data.lines[0].revision.id).toBe(
          original.data.revision.id
        )
        expect(details.data.lines[0].revision.design_version).toBe("v1")

        const earlierPanda = (
          await api.get("/admin/products?handle=dev-ica-panda", {
            headers: adminHeaders(),
          })
        ).data.products[0].id
        const pandaRevision = await uploadRevision(
          earlierPanda,
          { design_version: "panda-after-order" },
          stl("panda-after-order")
        )
        expect(pandaRevision.status).toBe(201)

        const earlierDetails = await api.get(
          `/admin/ica-manufacturing/orders/${earlierOrder.id}`,
          { headers: adminHeaders() }
        )
        expect(earlierDetails.data.lines[0].revision).toBeNull()
      })

      it("rejects anonymous and customer requests to manufacturing endpoints", async () => {
        const created = await uploadRevision(
          organizerId,
          { design_version: "v1" },
          stl("organizer-v1")
        )
        const revisionId = created.data.revision.id

        const paths = [
          `/admin/ica-manufacturing/products/${organizerId}`,
          `/admin/ica-manufacturing/revisions/${revisionId}/download`,
        ]
        for (const requestPath of paths) {
          const anonymous = await api.get(requestPath, {
            validateStatus: () => true,
          })
          expect(anonymous.status).toBe(401)
        }

        const anonymousUpload = await api.post(
          `/admin/ica-manufacturing/products/${organizerId}/revisions`,
          {},
          { validateStatus: () => true }
        )
        expect(anonymousUpload.status).toBe(401)

        const email = "manufacturing-customer@example.com"
        const password = "customer-password"
        const registration = await api.post(
          "/auth/customer/emailpass/register",
          { email, password }
        )
        await api.post(
          "/store/customers",
          { email },
          {
            headers: {
              ...storeHeaders(),
              Authorization: `Bearer ${registration.data.token}`,
            },
          }
        )
        const login = await api.post("/auth/customer/emailpass", {
          email,
          password,
        })
        const customerHeaders = {
          ...storeHeaders(),
          Authorization: `Bearer ${login.data.token}`,
        }

        for (const requestPath of paths) {
          const customer = await api.get(requestPath, {
            headers: customerHeaders,
            validateStatus: () => true,
          })
          expect(customer.status).toBe(401)
        }

        const storeRoute = await api.get(
          `/store/ica-manufacturing/revisions/${revisionId}/download`,
          { headers: customerHeaders, validateStatus: () => true }
        )
        expect(storeRoute.status).toBeGreaterThanOrEqual(400)
      })

      it("keeps the revision saved for an order after newer revisions are uploaded and uses variant overrides", async () => {
        const first = await uploadRevision(
          organizerId,
          { design_version: "v1", notes: "private-production-note" },
          stl("organizer-v1"),
          "organizer-v1.stl"
        )
        expect(first.status).toBe(201)

        const override = await uploadRevision(
          organizerId,
          { design_version: "gold-v1", variant_id: goldVariantId },
          stl("midnight-gold-v1"),
          "midnight-gold-v1.stl"
        )
        expect(override.status).toBe(201)

        const pandaRevision = await uploadRevision(
          (
            await api.get("/admin/products?handle=dev-ica-panda", {
              headers: adminHeaders(),
            })
          ).data.products[0].id,
          { design_version: "panda-v1" },
          stl("panda-v1"),
          "panda-v1.stl"
        )
        expect(pandaRevision.status).toBe(201)

        const order = await placeOrder([goldVariantId, pandaVariantId])
        const links = await waitForLinks(order.id, 2)
        expect(links).toHaveLength(2)

        const goldLine = order.items.find(
          (item) => item.variant_id === goldVariantId
        )!
        const pandaLine = order.items.find(
          (item) => item.variant_id === pandaVariantId
        )!

        const before = await api.get(
          `/admin/ica-manufacturing/orders/${order.id}`,
          { headers: adminHeaders() }
        )
        const goldBefore = before.data.lines.find(
          (line: { line_item_id: string }) => line.line_item_id === goldLine.id
        )
        expect(goldBefore.revision.id).toBe(override.data.revision.id)
        expect(goldBefore.revision_source).toBe("variant_override")
        expect(goldBefore.combination_name).toBe("Midnight Gold")
        expect(
          goldBefore.regions.map(
            (region: { region_name: string; color: { name: string } }) =>
              `${region.region_name}: ${region.color.name}`
          )
        ).toEqual(["Body: Black", "Drawer: Gold", "Handle: Black"])

        const pandaBefore = before.data.lines.find(
          (line: { line_item_id: string }) => line.line_item_id === pandaLine.id
        )
        expect(pandaBefore.revision.id).toBe(pandaRevision.data.revision.id)
        expect(pandaBefore.revision_source).toBe("product_default")

        const newerOverride = await uploadRevision(
          organizerId,
          { design_version: "gold-v2", variant_id: goldVariantId },
          stl("midnight-gold-v2"),
          "midnight-gold-v2.stl"
        )
        expect(newerOverride.status).toBe(201)
        expect(newerOverride.data.revision.revision_number).toBe(2)

        const after = await api.get(
          `/admin/ica-manufacturing/orders/${order.id}`,
          { headers: adminHeaders() }
        )
        const goldAfter = after.data.lines.find(
          (line: { line_item_id: string }) => line.line_item_id === goldLine.id
        )
        expect(goldAfter.revision.id).toBe(override.data.revision.id)
        expect(goldAfter.revision.design_version).toBe("gold-v1")

        const download = await api.get(
          `/admin/ica-manufacturing/orders/${order.id}/lines/${goldLine.id}/download`,
          {
            headers: adminHeaders(),
            responseType: "text",
            validateStatus: () => true,
          }
        )
        expect(download.status).toBe(200)
        expect(download.data).toBe(stl("midnight-gold-v1"))

        const listing = await api.get(
          `/admin/ica-manufacturing/products/${organizerId}`,
          { headers: adminHeaders() }
        )
        const goldCombination = listing.data.combinations.find(
          (entry: { variant_id: string }) => entry.variant_id === goldVariantId
        )
        expect(goldCombination.current.id).toBe(newerOverride.data.revision.id)
        expect(goldCombination.revisions).toHaveLength(2)

        const newOrder = await placeOrder([goldVariantId])
        await waitForLinks(newOrder.id, 1)
        const newDetails = await api.get(
          `/admin/ica-manufacturing/orders/${newOrder.id}`,
          { headers: adminHeaders() }
        )
        expect(newDetails.data.lines[0].revision.id).toBe(
          newerOverride.data.revision.id
        )

        const storeOrder = await api.get(`/store/orders/${order.id}`, {
          headers: storeHeaders(),
          params: {
            fields:
              "*items,*items.metadata,*items.variant,*items.product",
          },
        })
        const storeOrderText = JSON.stringify(storeOrder.data)
        for (const field of PRIVATE_FIELDS) {
          expect(storeOrderText).not.toContain(field)
        }

        const catalog = await api.get(
          `/store/ica-catalog/products/${organizerId}`,
          { headers: storeHeaders() }
        )
        const catalogList = await api.get("/store/ica-catalog/products", {
          headers: storeHeaders(),
        })
        const storeProduct = await api.get(`/store/products/${organizerId}`, {
          headers: {
            ...storeHeaders(),
          },
          params: {
            fields: "*variants,*variants.metadata,*images,metadata",
            region_id: regionId,
          },
        })
        for (const response of [catalog, catalogList, storeProduct]) {
          const text = JSON.stringify(response.data)
          for (const field of PRIVATE_FIELDS) {
            expect(text).not.toContain(field)
          }
        }
      })
    })
  },
})
