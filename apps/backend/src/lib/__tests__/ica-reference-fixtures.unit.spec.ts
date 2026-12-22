import {
  ICA_REFERENCE_COLORS,
  ICA_REFERENCE_PRODUCTS,
  getDistinctSwatchColorSlugs,
  isVariantMulticolor,
  isVariantPurchasable,
} from "../ica-reference-fixtures"

describe("ICA reference fixtures (Phase 1 dev harness)", () => {
  const colorMap = new Map(ICA_REFERENCE_COLORS.map((c) => [c.slug, c]))

  it("defines Vase, Panda, and Organizer with valid color references and unique SKUs", () => {
    expect(ICA_REFERENCE_PRODUCTS.map((p) => p.titleEn)).toEqual([
      "Vase",
      "Panda",
      "Organizer",
    ])

    const seenSkus = new Set<string>()

    for (const product of ICA_REFERENCE_PRODUCTS) {
      expect(product.lengthMm).toBeGreaterThan(0)
      expect(product.widthMm).toBeGreaterThan(0)
      expect(product.heightMm).toBeGreaterThan(0)
      expect(product.weightGrams).toBeGreaterThan(0)
      expect(product.variants.length).toBeGreaterThan(0)

      const expectedRegions = product.variants[0].regions.map(
        (r) => r.regionNameEn
      )

      for (const variant of product.variants) {
        expect(seenSkus.has(variant.sku)).toBe(false)
        seenSkus.add(variant.sku)

        const regionNames = variant.regions.map((r) => r.regionNameEn)
        expect(new Set(regionNames).size).toBe(regionNames.length)
        expect(regionNames).toEqual(expectedRegions)

        for (const region of variant.regions) {
          expect(colorMap.has(region.colorSlug)).toBe(true)
        }

        if (variant.mode === "made_to_order") {
          expect(variant.prepMinDays).toBeDefined()
          expect(variant.prepMaxDays).toBeDefined()
          expect(variant.prepMinDays!).toBeLessThanOrEqual(variant.prepMaxDays!)
        }
      }
    }
  })

  it("deduplicates Midnight Gold swatch colors while retaining all 3 regions", () => {
    const organizer = ICA_REFERENCE_PRODUCTS.find(
      (p) => p.titleEn === "Organizer"
    )!
    const midnightGold = organizer.variants.find(
      (v) => v.combinationNameEn === "Midnight Gold"
    )!

    expect(midnightGold.regions).toHaveLength(3)
    expect(getDistinctSwatchColorSlugs(midnightGold)).toEqual(["black", "gold"])
    expect(isVariantMulticolor(midnightGold)).toBe(true)
    expect(isVariantPurchasable(midnightGold)).toBe(true)
  })

  it("enforces Phase 5 variant-level filter expectations on the reference fixtures", () => {
    const matchesVariant = (
      colorFamily: string,
      opts: { readyToShipOnly?: boolean; multicolorOnly?: boolean } = {}
    ) =>
      ICA_REFERENCE_PRODUCTS.filter((product) =>
        product.variants.some((variant) => {
          if (!isVariantPurchasable(variant)) {
            return false
          }
          if (opts.readyToShipOnly && variant.mode !== "ready_to_ship") {
            return false
          }
          if (opts.multicolorOnly && !isVariantMulticolor(variant)) {
            return false
          }
          return variant.regions.some(
            (r) => colorMap.get(r.colorSlug)?.family === colorFamily
          )
        })
      ).map((p) => p.titleEn)

    // Black finds Panda and Organizer
    expect(matchesVariant("black")).toEqual(["Panda", "Organizer"])

    // Black + Ready to ship excludes Organizer because Arctic lacks black
    expect(matchesVariant("black", { readyToShipOnly: true })).toEqual([])

    // Blue + Multicolor finds Organizer (Arctic) and excludes Vase
    expect(matchesVariant("blue", { multicolorOnly: true })).toEqual([
      "Organizer",
    ])
  })

  it("treats paused Monochrome organizer as unpurchasable", () => {
    const organizer = ICA_REFERENCE_PRODUCTS.find(
      (p) => p.titleEn === "Organizer"
    )!
    const monochrome = organizer.variants.find(
      (v) => v.combinationNameEn === "Monochrome"
    )!

    expect(isVariantPurchasable(monochrome)).toBe(false)
  })
})
