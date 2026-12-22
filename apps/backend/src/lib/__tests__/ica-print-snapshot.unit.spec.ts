import {
  buildIcaPrintSnapshot,
  isTimingConfirmedOnContact,
  pricesDiffer,
  quantityLimitFor,
  readIcaPrintSnapshot,
  selectMatchingThumbnail,
  summarizePreparation,
} from "../ica-print-snapshot"
import {
  ColorSwatchRecord,
  ResolvedAvailability,
  VariantPrintConfigRecord,
} from "../ica-catalog-rules"

const gold: ColorSwatchRecord = {
  id: "icacol_gold",
  slug: "gold",
  name: "Gold",
  name_ar: "ذهبي",
  family: "gold",
  hex: "#D4AF37",
  is_archived: false,
}

const black: ColorSwatchRecord = {
  id: "icacol_black",
  slug: "black",
  name: "Black",
  name_ar: "أسود",
  family: "black",
  hex: "#000000",
  is_archived: false,
}

const config = {
  id: "icavc_1",
  variant_id: "variant_gold",
  product_id: "prod_org",
  combination_name: "Midnight Gold",
  combination_name_ar: "ذهبي منتصف الليل",
  is_paused: false,
  max_mto_quantity: 5,
  region_assignments: [
    {
      id: "r2",
      region_name: "Drawer",
      region_name_ar: "الدرج",
      rank: 1,
      color_swatch_id: gold.id,
    },
    {
      id: "r1",
      region_name: "Body",
      region_name_ar: "الجسم",
      rank: 0,
      color_swatch_id: black.id,
    },
    {
      id: "r3",
      region_name: "Handle",
      rank: 2,
      color_swatch_id: black.id,
    },
  ],
} as unknown as VariantPrintConfigRecord

const mto: ResolvedAvailability = {
  mode: "made_to_order",
  is_paused: false,
  purchasable: true,
  reason: null,
  available_stock: null,
  max_quantity: 5,
  prep_min_days: 1,
  prep_max_days: 3,
}

describe("ICA print snapshot", () => {
  it("stores the combination, ordered regions, colors, preparation and thumbnail", () => {
    const snapshot = buildIcaPrintSnapshot({
      variantId: "variant_gold",
      sku: "ICA-DEV-ORG-GOLD",
      productId: "prod_org",
      productTitle: "Organizer",
      productHandle: "dev-ica-organizer",
      config,
      availability: mto,
      colorsById: new Map([
        [gold.id, gold],
        [black.id, black],
      ]),
      thumbnail: "/gold.png",
      unitPrice: 450,
      quantity: 1,
    })

    expect(snapshot.combination_name).toBe("Midnight Gold")
    expect(snapshot.combination_name_ar).toBe("ذهبي منتصف الليل")
    expect(snapshot.regions.map((region) => region.region_name)).toEqual([
      "Body",
      "Drawer",
      "Handle",
    ])
    expect(snapshot.regions[1].color).toMatchObject({
      id: "icacol_gold",
      name: "Gold",
      name_ar: "ذهبي",
      hex: "#D4AF37",
    })
    expect(snapshot.prep_min_days).toBe(1)
    expect(snapshot.prep_max_days).toBe(3)
    expect(snapshot.thumbnail).toBe("/gold.png")
    expect(snapshot.unit_price).toBe(450)
    expect(readIcaPrintSnapshot({ ica_print_snapshot: snapshot })).toEqual(snapshot)
  })

  it("rejects metadata without a valid snapshot", () => {
    expect(readIcaPrintSnapshot(null)).toBeNull()
    expect(readIcaPrintSnapshot({ ica_print_snapshot: "Gold" })).toBeNull()
    expect(readIcaPrintSnapshot({ ica_print_snapshot: { variant_id: "x" } })).toBeNull()
  })
})

describe("matching thumbnail", () => {
  const images = [
    { url: "/arctic.png", rank: 0, variant_ids: ["variant_arctic"] },
    { url: "/gold.png", rank: 2, variant_ids: ["variant_gold"] },
    { url: "/neutral.png", rank: 1, variant_ids: [] },
  ]
  const combinations = ["variant_arctic", "variant_gold", "variant_mono"]

  it("uses the image assigned to the variant", () => {
    expect(
      selectMatchingThumbnail(images, "variant_gold", combinations, "/product.png")
    ).toBe("/gold.png")
  })

  it("uses a neutral image when the variant has no assigned image", () => {
    expect(
      selectMatchingThumbnail(images, "variant_mono", combinations, "/product.png")
    ).toBe("/neutral.png")
  })

  it("falls back to the product thumbnail", () => {
    expect(
      selectMatchingThumbnail(
        [{ url: "/arctic.png", rank: 0, variant_ids: ["variant_arctic"] }],
        "variant_mono",
        combinations,
        "/product.png"
      )
    ).toBe("/product.png")
  })
})

describe("preparation summary", () => {
  it("uses the longest made-to-order window and marks mixed carts", () => {
    const summary = summarizePreparation([
      {
        mode: "ready_to_ship",
        prep_min_days: null,
        prep_max_days: null,
        timing_confirmed_on_contact: false,
      },
      {
        mode: "made_to_order",
        prep_min_days: 1,
        prep_max_days: 3,
        timing_confirmed_on_contact: false,
      },
      {
        mode: "made_to_order",
        prep_min_days: 2,
        prep_max_days: 4,
        timing_confirmed_on_contact: true,
      },
    ])

    expect(summary.mixed).toBe(true)
    expect(summary.prep_min_days).toBe(2)
    expect(summary.prep_max_days).toBe(4)
    expect(summary.timing_confirmed_on_contact).toBe(true)
  })
})

describe("price comparison and quantity limits", () => {
  it("detects changed prices and ignores missing prices", () => {
    expect(pricesDiffer(450, 470)).toBe(true)
    expect(pricesDiffer(450, 450)).toBe(false)
    expect(pricesDiffer(null, 450)).toBe(false)
  })

  it("limits ready-to-ship quantity to stock and made-to-order quantity to its maximum", () => {
    expect(
      quantityLimitFor({
        ...mto,
        mode: "ready_to_ship",
        available_stock: 1,
        max_quantity: 1,
      })
    ).toBe(1)
    expect(quantityLimitFor(mto)).toBe(5)
    expect(quantityLimitFor({ ...mto, max_quantity: null })).toBe(100)
    expect(quantityLimitFor({ ...mto, purchasable: false })).toBe(0)
  })

  it("flags made-to-order quantities at the configured threshold", () => {
    expect(isTimingConfirmedOnContact("made_to_order", 5, 5)).toBe(true)
    expect(isTimingConfirmedOnContact("made_to_order", 4, 5)).toBe(false)
    expect(isTimingConfirmedOnContact("ready_to_ship", 5, 5)).toBe(false)
    expect(isTimingConfirmedOnContact("made_to_order", 50, null)).toBe(false)
  })
})
