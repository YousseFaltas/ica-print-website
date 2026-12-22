import {
  assertVariantCanBePurchased,
  ColorSwatchRecord,
  deduplicateSwatchColors,
  formatDimensionsCm,
  getInventoryFlagsForMode,
  mmToCm,
  ProductPrintSpecRecord,
  resolveVariantAvailability,
  toPublicVariantPrintConfig,
  validateColorSwatchInput,
  validateConsistentProductRegionSets,
  validatePrepRange,
  validateProductPrintSpecInput,
  validateVariantRegionAssignments,
  VariantPrintConfigRecord,
} from "../ica-catalog-rules"

const sampleColors: ColorSwatchRecord[] = [
  {
    id: "icacol_black",
    slug: "black",
    name: "Black",
    name_ar: "أسود",
    family: "black",
    hex: "#111827",
    is_archived: false,
  },
  {
    id: "icacol_gold",
    slug: "gold",
    name: "Gold",
    name_ar: "ذهبي",
    family: "gold",
    hex: "#D4AF37",
    finish: "Silk",
    is_archived: false,
  },
  {
    id: "icacol_archived",
    slug: "old-green",
    name: "Old Green",
    name_ar: null,
    family: "green",
    hex: "#16A34A",
    is_archived: true,
  },
]

const colorsById = new Map(sampleColors.map((c) => [c.id, c]))

describe("ICA catalog domain rules", () => {
  it("converts mm measurements to L x W x H cm", () => {
    expect(mmToCm(160)).toBe(16)
    expect(mmToCm(75.5)).toBe(7.55)
    expect(formatDimensionsCm(160, 120, 95)).toEqual({
      length_cm: 16,
      width_cm: 12,
      height_cm: 9.5,
      formatted: "16 × 12 × 9.5 cm",
    })
  })

  it("validates color swatches and rejects missing hex/image or bad format", () => {
    expect(() =>
      validateColorSwatchInput({
        slug: "matte-black",
        name: "Matte Black",
        family: "black",
        hex: "#111827",
      })
    ).not.toThrow()

    expect(() =>
      validateColorSwatchInput({
        slug: "Bad Slug",
        name: "Bad",
        family: "black",
        hex: "#111827",
      })
    ).toThrow(/kebab-case/)

    expect(() =>
      validateColorSwatchInput({
        slug: "no-visual",
        name: "No Visual",
        family: "black",
      })
    ).toThrow(/hex value or a swatch image/)

    expect(() =>
      validateColorSwatchInput({
        slug: "bad-hex",
        name: "Bad Hex",
        family: "black",
        hex: "#FFF",
      })
    ).toThrow(/#RRGGBB/)
  })

  it("validates positive dimensions and made-to-order preparation ranges", () => {
    expect(() =>
      validateProductPrintSpecInput({
        material: "PLA",
        length_mm: 90,
        width_mm: 90,
        height_mm: 180,
        weight_g: 165,
        default_fulfillment_mode: "ready_to_ship",
      })
    ).not.toThrow()

    expect(() =>
      validateProductPrintSpecInput({
        material: "PLA",
        length_mm: 0,
        width_mm: 90,
        height_mm: 180,
        weight_g: 165,
        default_fulfillment_mode: "ready_to_ship",
      })
    ).toThrow(/length_mm/)

    expect(() => validatePrepRange("made_to_order", null, null)).toThrow(
      /required/
    )
    expect(() => validatePrepRange("made_to_order", 4, 2)).toThrow(
      /cannot exceed/
    )
    expect(() => validatePrepRange("made_to_order", 2, 4)).not.toThrow()
  })

  it("validates variant regions: rejects empty, duplicates, unknown or archived colors, allows repeated colors", () => {
    expect(() =>
      validateVariantRegionAssignments(
        [
          { region_name: "Body", color_swatch_id: "icacol_black" },
          { region_name: "Drawer", color_swatch_id: "icacol_gold" },
          { region_name: "Handle", color_swatch_id: "icacol_black" },
        ],
        colorsById
      )
    ).not.toThrow()

    expect(() => validateVariantRegionAssignments([], colorsById)).toThrow(
      /At least one region/
    )

    expect(() =>
      validateVariantRegionAssignments(
        [
          { region_name: "Body", color_swatch_id: "icacol_black" },
          { region_name: "  body ", color_swatch_id: "icacol_gold" },
        ],
        colorsById
      )
    ).toThrow(/Duplicate region name/)

    expect(() =>
      validateVariantRegionAssignments(
        [{ region_name: "Body", color_swatch_id: "icacol_missing" }],
        colorsById
      )
    ).toThrow(/Invalid color_swatch_id/)

    expect(() =>
      validateVariantRegionAssignments(
        [{ region_name: "Body", color_swatch_id: "icacol_archived" }],
        colorsById
      )
    ).toThrow(/archived/)

    expect(() =>
      validateVariantRegionAssignments(
        [{ region_name: "Body", color_swatch_id: "icacol_archived" }],
        colorsById,
        { allowArchivedColorIds: new Set(["icacol_archived"]) }
      )
    ).not.toThrow()
  })

  it("enforces consistent region sets across variants of the same product", () => {
    expect(() =>
      validateConsistentProductRegionSets([
        { variantLabel: "Midnight Gold", regionNames: ["Body", "Drawer", "Handle"] },
        { variantLabel: "Arctic", regionNames: ["handle", "Body", "Drawer"] },
      ])
    ).not.toThrow()

    expect(() =>
      validateConsistentProductRegionSets([
        { variantLabel: "Midnight Gold", regionNames: ["Body", "Drawer", "Handle"] },
        { variantLabel: "Broken", regionNames: ["Body", "Lid"] },
      ])
    ).toThrow(/Inconsistent region sets/)
  })

  it("resolves variant overrides before product defaults and enforces pause/stock rules", () => {
    const productSpec: ProductPrintSpecRecord = {
      id: "icaps_1",
      product_id: "prod_1",
      material: "PLA",
      length_mm: 160,
      width_mm: 120,
      height_mm: 95,
      weight_g: 280,
      default_fulfillment_mode: "made_to_order",
      is_active: true,
      default_prep_min_days: 1,
      default_prep_max_days: 3,
    }

    const midnightGold: VariantPrintConfigRecord = {
      id: "icavc_mg",
      variant_id: "var_mg",
      product_id: "prod_1",
      combination_name: "Midnight Gold",
      fulfillment_mode_override: null,
      is_paused: false,
      region_assignments: [
        { id: "r1", region_name: "Body", rank: 0, color_swatch_id: "icacol_black" },
        { id: "r2", region_name: "Drawer", rank: 1, color_swatch_id: "icacol_gold" },
        { id: "r3", region_name: "Handle", rank: 2, color_swatch_id: "icacol_black" },
      ],
    }

    const mgAvail = resolveVariantAvailability(productSpec, midnightGold, 0)
    expect(mgAvail.mode).toBe("made_to_order")
    expect(mgAvail.purchasable).toBe(true)
    expect(mgAvail.prep_min_days).toBe(1)
    expect(mgAvail.prep_max_days).toBe(3)
    expect(() => assertVariantCanBePurchased(mgAvail, 2, "Midnight Gold")).not.toThrow()

    const mgPublic = toPublicVariantPrintConfig(
      productSpec,
      midnightGold,
      colorsById,
      0
    )
    expect(mgPublic.regions).toHaveLength(3)
    expect(deduplicateSwatchColors(mgPublic.regions).map((c) => c.slug)).toEqual([
      "black",
      "gold",
    ])
    expect(mgPublic.is_multicolor).toBe(true)

    const arctic: VariantPrintConfigRecord = {
      id: "icavc_arc",
      variant_id: "var_arc",
      product_id: "prod_1",
      combination_name: "Arctic",
      fulfillment_mode_override: "ready_to_ship",
      is_paused: false,
    }

    const arcticOneUnit = resolveVariantAvailability(productSpec, arctic, 1)
    expect(arcticOneUnit.mode).toBe("ready_to_ship")
    expect(arcticOneUnit.purchasable).toBe(true)
    expect(arcticOneUnit.max_quantity).toBe(1)
    expect(() => assertVariantCanBePurchased(arcticOneUnit, 1, "Arctic")).not.toThrow()
    expect(() => assertVariantCanBePurchased(arcticOneUnit, 2, "Arctic")).toThrow(
      /Only 1 unit/
    )

    const arcticDepleted = resolveVariantAvailability(productSpec, arctic, 0)
    expect(arcticDepleted.purchasable).toBe(false)
    expect(arcticDepleted.reason).toBe("out_of_stock")
    expect(() => assertVariantCanBePurchased(arcticDepleted, 1, "Arctic")).toThrow(
      /out of stock/
    )

    const monochrome: VariantPrintConfigRecord = {
      id: "icavc_mono",
      variant_id: "var_mono",
      product_id: "prod_1",
      combination_name: "Monochrome",
      fulfillment_mode_override: null,
      is_paused: true,
    }

    const monoAvail = resolveVariantAvailability(productSpec, monochrome, 10)
    expect(monoAvail.purchasable).toBe(false)
    expect(monoAvail.reason).toBe("paused")
    expect(() => assertVariantCanBePurchased(monoAvail, 1, "Monochrome")).toThrow(
      /paused/
    )

    expect(getInventoryFlagsForMode("ready_to_ship")).toEqual({
      manage_inventory: true,
      allow_backorder: false,
    })
    expect(getInventoryFlagsForMode("made_to_order")).toEqual({
      manage_inventory: true,
      allow_backorder: true,
    })
  })
})
