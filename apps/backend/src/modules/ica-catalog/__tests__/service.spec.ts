import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { ICA_CATALOG_MODULE } from ".."
import IcaCatalogModuleService from "../service"
import IcaColorSwatch from "../models/color-swatch"
import IcaProductPrintSpec from "../models/product-print-spec"
import IcaVariantPrintConfig from "../models/variant-print-config"
import IcaVariantRegionAssignment from "../models/variant-region-assignment"

jest.setTimeout(60 * 1000)

moduleIntegrationTestRunner<IcaCatalogModuleService>({
  moduleName: ICA_CATALOG_MODULE,
  moduleModels: [
    IcaColorSwatch,
    IcaProductPrintSpec,
    IcaVariantPrintConfig,
    IcaVariantRegionAssignment,
  ],
  resolve: "./src/modules/ica-catalog",
  testSuite: ({ service }) => {
    describe("IcaCatalogModuleService", () => {
      it("creates colors, product specs, variant configs, and ordered region assignments", async () => {
        const black = await service.createIcaColorSwatches({
          slug: "black",
          name: "Black",
          name_ar: "أسود",
          family: "black",
          hex: "#111827",
          finish: "Matte",
        })

        const gold = await service.createIcaColorSwatches({
          slug: "gold",
          name: "Gold",
          name_ar: "ذهبي",
          family: "gold",
          hex: "#D4AF37",
          finish: "Silk",
        })

        const spec = await service.createIcaProductPrintSpecs({
          product_id: "prod_test_org",
          material: "PLA",
          length_mm: 160,
          width_mm: 120,
          height_mm: 95,
          weight_g: 280,
          default_fulfillment_mode: "made_to_order",
          default_prep_min_days: 1,
          default_prep_max_days: 3,
        })

        const config = await service.createIcaVariantPrintConfigs({
          variant_id: "variant_test_mg",
          product_id: spec.product_id,
          combination_name: "Midnight Gold",
          combination_name_ar: "أسود وذهبي",
          is_paused: false,
        })

        await service.createIcaVariantRegionAssignments([
          {
            variant_print_config_id: config.id,
            color_swatch_id: black.id,
            region_name: "Body",
            region_name_ar: "الجسم",
            rank: 0,
          },
          {
            variant_print_config_id: config.id,
            color_swatch_id: gold.id,
            region_name: "Drawer",
            region_name_ar: "الدرج",
            rank: 1,
          },
          {
            variant_print_config_id: config.id,
            color_swatch_id: black.id,
            region_name: "Handle",
            region_name_ar: "المقبض",
            rank: 2,
          },
        ])

        const loaded = await service.retrieveIcaVariantPrintConfig(config.id, {
          relations: ["region_assignments", "region_assignments.color_swatch"],
        })

        expect(loaded.combination_name).toBe("Midnight Gold")
        expect(loaded.region_assignments).toHaveLength(3)

        const sorted = [...loaded.region_assignments].sort(
          (a, b) => a.rank - b.rank
        )
        expect(sorted.map((r) => r.region_name)).toEqual([
          "Body",
          "Drawer",
          "Handle",
        ])
        expect(sorted.map((r) => r.color_swatch.slug)).toEqual([
          "black",
          "gold",
          "black",
        ])
      })
    })
  },
})
