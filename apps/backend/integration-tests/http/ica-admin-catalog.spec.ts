import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createSalesChannelsWorkflow,
  createStoresWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
} from "@medusajs/medusa/core-flows"
import setupEgyptStore from "../../src/scripts/setup-egypt-store"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Phase 3 Admin Catalog API — end-to-end shop owner flow", () => {
      let adminAuthHeader: string
      let publishableKey: string
      let salesChannelId: string
      let shippingProfileId: string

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
              salesChannelsData: [{ name: "Admin Test Channel" }],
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
                  name: "ICA Admin Test",
                  supported_currencies: [
                    { currency_code: "egp", is_default: true },
                  ],
                  default_sales_channel_id: salesChannelId,
                },
              ],
            },
          })
        }

        await setupEgyptStore({ container, args: [] })

        const { data: profiles } = await query.graph({
          entity: "shipping_profile",
          fields: ["id"],
        })
        shippingProfileId = profiles[0].id

        const {
          result: [pubKey, secretKey],
        } = await createApiKeysWorkflow(container).run({
          input: {
            api_keys: [
              {
                title: "Phase 3 Store Key",
                type: "publishable",
                created_by: "",
              },
              {
                title: "Phase 3 Admin Secret Key",
                type: "secret",
                created_by: "",
              },
            ],
          },
        })

        publishableKey = pubKey.token
        adminAuthHeader = `Basic ${Buffer.from(`${secretKey.token}:`).toString("base64")}`

        await linkSalesChannelsToApiKeyWorkflow(container).run({
          input: {
            id: pubKey.id,
            add: [salesChannelId],
          },
        })
      })

      it("creates colors & Organizer via Admin HTTP APIs, updates Arctic price, pauses Monochrome, publishes, and verifies Store API", async () => {
        const adminHeaders = { Authorization: adminAuthHeader }
        const storeHeaders = { "x-publishable-api-key": publishableKey }

        // 1. Create colors via /admin/ica-catalog/colors
        const colorPayloads = [
          { slug: "black", name: "Black", name_ar: "أسود", family: "black", hex: "#111827" },
          { slug: "gold", name: "Gold", name_ar: "ذهبي", family: "gold", hex: "#D4AF37", finish: "Silk" },
          { slug: "blue", name: "Blue", name_ar: "أزرق", family: "blue", hex: "#2563EB" },
          { slug: "white", name: "White", name_ar: "أبيض", family: "white", hex: "#F9FAFB" },
        ]
        const colorIds: Record<string, string> = {}

        for (const payload of colorPayloads) {
          const res = await api.post("/admin/ica-catalog/colors", payload, {
            headers: adminHeaders,
          })
          expect(res.status).toBe(201)
          colorIds[payload.slug] = res.data.color.id
        }

        // 2. Create a bare draft product through native Admin API (like Medusa's Create Product drawer)
        const createProdRes = await api.post(
          "/admin/products",
          {
            title: "Desk Organizer",
            handle: "admin-desk-organizer",
            status: "draft",
            shipping_profile_id: shippingProfileId,
            sales_channels: [{ id: salesChannelId }],
            options: [{ title: "Color", values: ["Placeholder"] }],
            images: [
              { url: "https://example.com/org-neutral.jpg" },
              { url: "https://example.com/org-midnight-gold.jpg" },
              { url: "https://example.com/org-arctic.jpg" },
            ],
          },
          { headers: adminHeaders }
        )
        expect(createProdRes.status).toBe(200)
        const product = createProdRes.data.product
        const productId: string = product.id
        const imageIds: string[] = (product.images ?? []).map(
          (i: { id: string }) => i.id
        )

        // 3. Attempting to publish before specs/combinations fails on server
        await expect(
          api.post(
            `/admin/products/${productId}`,
            { status: "published" },
            { headers: adminHeaders }
          )
        ).rejects.toMatchObject({ response: { status: 400 } })

        // 4. Save Physical Specifications via Admin API
        const specRes = await api.post(
          `/admin/ica-catalog/products/${productId}/print-spec`,
          {
            material: "PLA",
            material_ar: "PLA",
            length_mm: 160,
            width_mm: 120,
            height_mm: 95,
            weight_g: 280,
            default_fulfillment_mode: "made_to_order",
            default_prep_min_days: 1,
            default_prep_max_days: 3,
            is_active: true,
          },
          { headers: adminHeaders }
        )
        expect(specRes.status).toBe(200)
        expect(specRes.data.print_spec.dimensions_cm.formatted).toBe(
          "16 × 12 × 9.5 cm"
        )

        // 5. Add all 3 combinations via atomic POST /admin/ica-catalog/products/:id/combinations
        const mgRes = await api.post(
          `/admin/ica-catalog/products/${productId}/combinations`,
          {
            combination_name: "Midnight Gold",
            combination_name_ar: "أسود وذهبي",
            sku: "ADMIN-ORG-MG",
            egp_price: 450,
            stocked_quantity: 0,
            image_ids: [imageIds[1]],
            region_assignments: [
              { region_name: "Body", region_name_ar: "الجسم", color_swatch_id: colorIds.black },
              { region_name: "Drawer", region_name_ar: "الدرج", color_swatch_id: colorIds.gold },
              { region_name: "Handle", region_name_ar: "المقبض", color_swatch_id: colorIds.black },
            ],
          },
          { headers: adminHeaders }
        )
        expect(mgRes.status).toBe(201)

        const arcticRes = await api.post(
          `/admin/ica-catalog/products/${productId}/combinations`,
          {
            combination_name: "Arctic",
            combination_name_ar: "أزرق وأبيض",
            sku: "ADMIN-ORG-ARCTIC",
            egp_price: 400,
            fulfillment_mode_override: "ready_to_ship",
            stocked_quantity: 1,
            image_ids: [imageIds[2]],
            region_assignments: [
              { region_name: "Body", region_name_ar: "الجسم", color_swatch_id: colorIds.blue },
              { region_name: "Drawer", region_name_ar: "الدرج", color_swatch_id: colorIds.white },
              { region_name: "Handle", region_name_ar: "المقبض", color_swatch_id: colorIds.blue },
            ],
          },
          { headers: adminHeaders }
        )
        expect(arcticRes.status).toBe(201)
        const arcticVariantId: string = arcticRes.data.variant_id

        const monoRes = await api.post(
          `/admin/ica-catalog/products/${productId}/combinations`,
          {
            combination_name: "Monochrome",
            combination_name_ar: "أبيض وأسود",
            sku: "ADMIN-ORG-MONO",
            egp_price: 400,
            is_paused: false,
            region_assignments: [
              { region_name: "Body", region_name_ar: "الجسم", color_swatch_id: colorIds.white },
              { region_name: "Drawer", region_name_ar: "الدرج", color_swatch_id: colorIds.black },
              { region_name: "Handle", region_name_ar: "المقبض", color_swatch_id: colorIds.white },
            ],
          },
          { headers: adminHeaders }
        )
        expect(monoRes.status).toBe(201)
        const monoVariantId: string = monoRes.data.variant_id

        // 6. Publish the product through native Admin API
        const publishRes = await api.post(
          `/admin/products/${productId}`,
          { status: "published" },
          { headers: adminHeaders }
        )
        expect(publishRes.status).toBe(200)
        expect(publishRes.data.product.status).toBe("published")

        // 7. Edit Arctic price (400 -> 425 EGP) and pause Monochrome on the published product
        const updateArcticRes = await api.post(
          `/admin/ica-catalog/products/${productId}/combinations`,
          {
            variant_id: arcticVariantId,
            combination_name: "Arctic",
            combination_name_ar: "أزرق وأبيض",
            sku: "ADMIN-ORG-ARCTIC",
            egp_price: 425,
            fulfillment_mode_override: "ready_to_ship",
            stocked_quantity: 1,
            image_ids: [imageIds[2]],
            region_assignments: [
              { region_name: "Body", region_name_ar: "الجسم", color_swatch_id: colorIds.blue },
              { region_name: "Drawer", region_name_ar: "الدرج", color_swatch_id: colorIds.white },
              { region_name: "Handle", region_name_ar: "المقبض", color_swatch_id: colorIds.blue },
            ],
          },
          { headers: adminHeaders }
        )
        expect(updateArcticRes.status).toBe(200)

        const pauseMonoRes = await api.post(
          `/admin/ica-catalog/variants/${monoVariantId}/print-config`,
          {
            combination_name: "Monochrome",
            combination_name_ar: "أبيض وأسود",
            is_paused: true,
            region_assignments: [
              { region_name: "Body", region_name_ar: "الجسم", color_swatch_id: colorIds.white },
              { region_name: "Drawer", region_name_ar: "الدرج", color_swatch_id: colorIds.black },
              { region_name: "Handle", region_name_ar: "المقبض", color_swatch_id: colorIds.white },
            ],
          },
          { headers: adminHeaders }
        )
        expect(pauseMonoRes.status).toBe(200)

        // 8. Reload Admin editor payload and verify reference_count + updated values
        const adminReloadRes = await api.get(
          `/admin/ica-catalog/products/${productId}/print-spec`,
          { headers: adminHeaders }
        )
        expect(adminReloadRes.status).toBe(200)
        expect(adminReloadRes.data.variants).toHaveLength(3)

        const reloadedArctic = adminReloadRes.data.variants.find(
          (v: { variant_id: string }) => v.variant_id === arcticVariantId
        )
        expect(reloadedArctic.egp_price).toBe(425)
        expect(reloadedArctic.stocked_quantity).toBe(1)
        expect(reloadedArctic.image_ids).toEqual([imageIds[2]])

        const colorsListRes = await api.get(
          "/admin/ica-catalog/colors?include_archived=true",
          { headers: adminHeaders }
        )
        const blackRow = colorsListRes.data.colors.find(
          (c: { slug: string }) => c.slug === "black"
        )
        expect(blackRow.reference_count).toBe(3)

        // 9. Verify saved values in the public Store API
        const storeRes = await api.get(
          "/store/ica-catalog/products/admin-desk-organizer",
          { headers: storeHeaders }
        )
        expect(storeRes.status).toBe(200)
        expect(storeRes.data.variants).toHaveLength(3)

        const storeMono = storeRes.data.variants.find(
          (v: { variant_id: string }) => v.variant_id === monoVariantId
        )
        expect(storeMono.availability.purchasable).toBe(false)
        expect(storeMono.availability.reason).toBe("paused")

        const storeMg = storeRes.data.variants.find(
          (v: { combination_name: string }) =>
            v.combination_name === "Midnight Gold"
        )
        expect(
          storeMg.swatch_colors.map((c: { slug: string }) => c.slug)
        ).toEqual(["black", "gold"])
      })
    })
  },
})
