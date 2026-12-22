import {
  combinationMatchesVariantFilters,
  listCatalogProducts,
  ListingCombination,
  ListingProduct,
} from "../ica-catalog-listing"
import {
  PublicColorSwatchDTO,
  ResolvedAvailability,
} from "../ica-catalog-rules"

const color = (
  id: string,
  family: PublicColorSwatchDTO["family"]
): PublicColorSwatchDTO => ({
  id,
  slug: id,
  name: id,
  name_ar: null,
  family,
  hex: "#000000",
  swatch_image_url: null,
  fallback_hex: null,
  finish: null,
  finish_ar: null,
  is_archived: false,
})

const availability = (
  mode: ResolvedAvailability["mode"],
  overrides: Partial<ResolvedAvailability> = {}
): ResolvedAvailability => ({
  mode,
  is_paused: false,
  purchasable: true,
  reason: null,
  available_stock: mode === "ready_to_ship" ? 2 : null,
  max_quantity: null,
  prep_min_days: null,
  prep_max_days: null,
  ...overrides,
})

const combination = (
  variantId: string,
  colors: PublicColorSwatchDTO[],
  price: number,
  avail: ResolvedAvailability,
  colorIds = colors.map((item) => item.id)
): ListingCombination => ({
  variant_id: variantId,
  combination_name: variantId,
  combination_name_ar: null,
  is_multicolor: new Set(colorIds).size >= 2,
  swatch_colors: colors,
  color_ids: colorIds,
  price,
  availability: avail,
})

const black = color("black", "black")
const white = color("white", "white")
const blue = color("blue", "blue")
const gold = color("gold", "gold")

const vase: ListingProduct = {
  id: "prod_vase",
  title: "Vase",
  handle: "dev-ica-vase",
  description: "Blue vase",
  thumbnail: null,
  created_at: "2026-12-22T10:00:00.000Z",
  categories: [],
  collection_id: null,
  combinations: [
    combination("vase_blue", [blue], 250, availability("ready_to_ship")),
  ],
}

const panda: ListingProduct = {
  id: "prod_panda",
  title: "Panda",
  handle: "dev-ica-panda",
  description: "Panda",
  thumbnail: null,
  created_at: "2026-12-22T11:00:00.000Z",
  categories: [],
  collection_id: null,
  combinations: [
    combination(
      "panda_classic",
      [white, black],
      350,
      availability("made_to_order")
    ),
  ],
}

const organizer: ListingProduct = {
  id: "prod_organizer",
  title: "Organizer",
  handle: "dev-ica-organizer",
  description: "Organizer",
  thumbnail: null,
  created_at: "2026-12-22T12:00:00.000Z",
  categories: [],
  collection_id: null,
  combinations: [
    combination(
      "midnight_gold",
      [black, gold],
      450,
      availability("made_to_order"),
      ["black", "gold", "black"]
    ),
    combination(
      "arctic",
      [white, blue],
      400,
      availability("ready_to_ship"),
      ["white", "blue", "white"]
    ),
    combination(
      "monochrome",
      [black, white],
      400,
      availability("made_to_order", {
        is_paused: true,
        purchasable: false,
        reason: "paused",
      })
    ),
  ],
}

const catalog = [vase, panda, organizer]
const titles = (filters: Parameters<typeof listCatalogProducts>[1]) =>
  listCatalogProducts(catalog, filters, [])
    .products.map((product) => product.title)
    .sort()

describe("ICA catalog listing filters", () => {
  it("returns Panda and Organizer for the black color family", () => {
    expect(titles({ color_families: ["black"] })).toEqual([
      "Organizer",
      "Panda",
    ])
  })

  it("excludes Organizer for black plus ready to ship", () => {
    expect(
      titles({ color_families: ["black"], availability: "ready_to_ship" })
    ).toEqual([])
  })

  it("returns Organizer through Arctic for blue plus multicolor and excludes Vase", () => {
    expect(titles({ color_families: ["blue"], multicolor: true })).toEqual([
      "Organizer",
    ])
  })

  it("requires every variant condition on the same combination", () => {
    const split: ListingProduct = {
      ...organizer,
      id: "prod_split",
      combinations: [
        combination(
          "black_mto",
          [black],
          100,
          availability("made_to_order")
        ),
        combination(
          "blue_rts",
          [blue],
          900,
          availability("ready_to_ship")
        ),
      ],
    }

    expect(
      listCatalogProducts(
        [split],
        {
          color_families: ["black"],
          availability: "ready_to_ship",
        },
        []
      ).count
    ).toBe(0)

    expect(
      listCatalogProducts(
        [split],
        { color_families: ["black"], max_price: 500 },
        []
      ).count
    ).toBe(1)

    expect(
      listCatalogProducts(
        [split],
        { color_families: ["blue"], max_price: 500 },
        []
      ).count
    ).toBe(0)
  })

  it("requires all selected color families on the same combination", () => {
    expect(
      titles({ color_families: ["black", "gold"] })
    ).toEqual(["Organizer"])
    expect(titles({ color_families: ["black", "blue"] })).toEqual([])
  })

  it("counts multicolor by distinct assigned color IDs", () => {
    const repeated = combination(
      "repeated",
      [black],
      100,
      availability("made_to_order"),
      ["black", "black", "black"]
    )
    expect(
      combinationMatchesVariantFilters(repeated, { multicolor: true })
    ).toBe(false)
    expect(
      combinationMatchesVariantFilters(repeated, { multicolor: false })
    ).toBe(true)

    const twoColors = combination(
      "two",
      [black, white],
      100,
      availability("made_to_order"),
      ["black", "white", "black"]
    )
    expect(combinationMatchesVariantFilters(twoColors, { multicolor: true })).toBe(
      true
    )
  })

  it("ignores paused and depleted combinations", () => {
    const pausedBlack = combination(
      "paused",
      [black],
      100,
      availability("made_to_order", {
        purchasable: false,
        is_paused: true,
        reason: "paused",
      })
    )
    const depletedBlack = combination(
      "depleted",
      [black],
      100,
      availability("ready_to_ship", {
        purchasable: false,
        reason: "out_of_stock",
        available_stock: 0,
      })
    )

    expect(
      combinationMatchesVariantFilters(pausedBlack, {
        color_families: ["black"],
      })
    ).toBe(false)
    expect(
      combinationMatchesVariantFilters(depletedBlack, {
        color_families: ["black"],
      })
    ).toBe(false)
  })

  it("keeps unavailable products in the unfiltered listing", () => {
    const soldOut: ListingProduct = {
      ...vase,
      id: "prod_sold_out",
      title: "Sold out vase",
      combinations: [
        combination(
          "sold_out",
          [blue],
          250,
          availability("ready_to_ship", {
            purchasable: false,
            reason: "out_of_stock",
            available_stock: 0,
          })
        ),
      ],
    }
    const unavailable: ListingProduct = {
      ...vase,
      id: "prod_paused",
      title: "Paused vase",
      combinations: [
        combination(
          "paused",
          [blue],
          250,
          availability("made_to_order", {
            purchasable: false,
            is_paused: true,
            reason: "paused",
          })
        ),
      ],
    }

    const result = listCatalogProducts([soldOut, unavailable], {}, [])
    expect(
      result.products.map((product) => [
        product.title,
        product.availability.status,
      ])
    ).toEqual(
      expect.arrayContaining([
        ["Sold out vase", "sold_out"],
        ["Paused vase", "unavailable"],
      ])
    )

    expect(
      listCatalogProducts(
        [soldOut, unavailable],
        { color_families: ["blue"] },
        []
      ).count
    ).toBe(0)
  })

  it("sorts by newest and by the lowest purchasable price, then paginates", () => {
    expect(
      listCatalogProducts(catalog, { order: "newest" }, []).products.map(
        (product) => product.title
      )
    ).toEqual(["Organizer", "Panda", "Vase"])

    expect(
      listCatalogProducts(catalog, { order: "price_asc" }, []).products.map(
        (product) => product.title
      )
    ).toEqual(["Vase", "Panda", "Organizer"])

    expect(
      listCatalogProducts(catalog, { order: "price_desc" }, []).products.map(
        (product) => product.title
      )
    ).toEqual(["Organizer", "Panda", "Vase"])

    const page = listCatalogProducts(
      catalog,
      { order: "price_asc", limit: 1, offset: 1 },
      []
    )
    expect(page.count).toBe(3)
    expect(page.products.map((product) => product.title)).toEqual(["Panda"])
  })

  it("summarizes price and quick add", () => {
    const result = listCatalogProducts(catalog, {}, [])
    const byTitle = new Map(
      result.products.map((product) => [product.title, product])
    )

    expect(byTitle.get("Organizer")?.price).toEqual({
      currency_code: "egp",
      min_price: 400,
      max_price: 450,
      show_from: true,
    })
    expect(
      byTitle.get("Organizer")?.availability.quick_add_variant_id
    ).toBeNull()
    expect(byTitle.get("Vase")?.availability.quick_add_variant_id).toBe(
      "vase_blue"
    )
    expect(byTitle.get("Panda")?.price.show_from).toBe(false)
  })

  it("filters by text and category", () => {
    expect(titles({ q: "blue" })).toEqual(["Vase"])

    const categorized: ListingProduct = {
      ...vase,
      categories: [
        {
          id: "pcat_child",
          name: "Child",
          handle: "child",
          parent_category_id: "pcat_parent",
        },
      ],
    }
    const categories = [
      {
        id: "pcat_parent",
        name: "Parent",
        handle: "parent",
        parent_category_id: null,
      },
      {
        id: "pcat_child",
        name: "Child",
        handle: "child",
        parent_category_id: "pcat_parent",
      },
    ]

    expect(
      listCatalogProducts(
        [categorized, panda],
        { category_ids: ["pcat_parent"] },
        categories
      ).products.map((product) => product.title)
    ).toEqual(["Vase"])
  })
})
