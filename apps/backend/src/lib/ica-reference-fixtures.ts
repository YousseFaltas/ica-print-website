export type ReferenceFulfillmentMode = "ready_to_ship" | "made_to_order"

export type ReferenceColorFamily = "black" | "white" | "blue" | "gold"

export type ReferenceColorFixture = {
  slug: string
  nameEn: string
  nameAr: string
  family: ReferenceColorFamily
  hex: string
  finish?: string
}

export type ReferenceRegionAssignment = {
  regionNameEn: string
  regionNameAr: string
  colorSlug: string
}

export type ReferenceVariantFixture = {
  sku: string
  combinationNameEn: string
  combinationNameAr: string
  priceEgp: number
  mode: ReferenceFulfillmentMode
  isPaused: boolean
  stockedQuantity: number
  prepMinDays?: number
  prepMaxDays?: number
  regions: ReferenceRegionAssignment[]
}

export type ReferenceProductFixture = {
  handle: string
  titleEn: string
  titleAr: string
  descriptionEn: string
  descriptionAr: string
  material: string
  lengthMm: number
  widthMm: number
  heightMm: number
  weightGrams: number
  defaultMode: ReferenceFulfillmentMode
  defaultPrepMinDays?: number
  defaultPrepMaxDays?: number
  variants: ReferenceVariantFixture[]
}

export const ICA_REFERENCE_COLORS: ReferenceColorFixture[] = [
  {
    slug: "blue",
    nameEn: "Blue",
    nameAr: "أزرق",
    family: "blue",
    hex: "#2563EB",
    finish: "Matte",
  },
  {
    slug: "white",
    nameEn: "White",
    nameAr: "أبيض",
    family: "white",
    hex: "#F8FAFC",
    finish: "Matte",
  },
  {
    slug: "black",
    nameEn: "Black",
    nameAr: "أسود",
    family: "black",
    hex: "#111827",
    finish: "Matte",
  },
  {
    slug: "gold",
    nameEn: "Gold",
    nameAr: "ذهبي",
    family: "gold",
    hex: "#D4AF37",
    finish: "Silk",
  },
]

export const ICA_REFERENCE_PRODUCTS: ReferenceProductFixture[] = [
  {
    handle: "dev-ica-vase",
    titleEn: "Vase",
    titleAr: "مزهرية",
    descriptionEn: "Development fixture: single-color 3D-printed vase.",
    descriptionAr: "بيانات تطوير: مزهرية مطبوعة ثلاثية الأبعاد بلون واحد.",
    material: "PLA",
    lengthMm: 90,
    widthMm: 90,
    heightMm: 180,
    weightGrams: 165,
    defaultMode: "ready_to_ship",
    variants: [
      {
        sku: "ICA-DEV-VASE-BLUE",
        combinationNameEn: "Blue",
        combinationNameAr: "أزرق",
        priceEgp: 250,
        mode: "ready_to_ship",
        isPaused: false,
        stockedQuantity: 2,
        regions: [
          {
            regionNameEn: "Entire object",
            regionNameAr: "القطعة بالكامل",
            colorSlug: "blue",
          },
        ],
      },
    ],
  },
  {
    handle: "dev-ica-panda",
    titleEn: "Panda",
    titleAr: "باندا",
    descriptionEn: "Development fixture: single-variant multicolor panda figurine.",
    descriptionAr: "بيانات تطوير: مجسم باندا متعدد الألوان بتشكيلة واحدة.",
    material: "PLA",
    lengthMm: 75,
    widthMm: 70,
    heightMm: 110,
    weightGrams: 120,
    defaultMode: "made_to_order",
    defaultPrepMinDays: 2,
    defaultPrepMaxDays: 4,
    variants: [
      {
        sku: "ICA-DEV-PANDA-CLASSIC",
        combinationNameEn: "Classic White & Black",
        combinationNameAr: "أبيض وأسود كلاسيكي",
        priceEgp: 350,
        mode: "made_to_order",
        isPaused: false,
        stockedQuantity: 0,
        prepMinDays: 2,
        prepMaxDays: 4,
        regions: [
          {
            regionNameEn: "Body",
            regionNameAr: "الجسم",
            colorSlug: "white",
          },
          {
            regionNameEn: "Ears and eyes",
            regionNameAr: "الأذنان والعينان",
            colorSlug: "black",
          },
        ],
      },
    ],
  },
  {
    handle: "dev-ica-organizer",
    titleEn: "Organizer",
    titleAr: "منظم مكتب",
    descriptionEn: "Development fixture: multi-variant 3D-printed desk organizer.",
    descriptionAr: "بيانات تطوير: منظم مكتب مطبوع ثلاثي الأبعاد بعدة تشكيلات ألوان.",
    material: "PLA",
    lengthMm: 160,
    widthMm: 120,
    heightMm: 95,
    weightGrams: 280,
    defaultMode: "made_to_order",
    defaultPrepMinDays: 1,
    defaultPrepMaxDays: 3,
    variants: [
      {
        sku: "ICA-DEV-ORG-MIDNIGHT-GOLD",
        combinationNameEn: "Midnight Gold",
        combinationNameAr: "أسود وذهبي",
        priceEgp: 450,
        mode: "made_to_order",
        isPaused: false,
        stockedQuantity: 0,
        prepMinDays: 1,
        prepMaxDays: 3,
        regions: [
          {
            regionNameEn: "Body",
            regionNameAr: "الجسم",
            colorSlug: "black",
          },
          {
            regionNameEn: "Drawer",
            regionNameAr: "الدرج",
            colorSlug: "gold",
          },
          {
            regionNameEn: "Handle",
            regionNameAr: "المقبض",
            colorSlug: "black",
          },
        ],
      },
      {
        sku: "ICA-DEV-ORG-ARCTIC",
        combinationNameEn: "Arctic",
        combinationNameAr: "أبيض وأزرق",
        priceEgp: 400,
        mode: "ready_to_ship",
        isPaused: false,
        stockedQuantity: 1,
        regions: [
          {
            regionNameEn: "Body",
            regionNameAr: "الجسم",
            colorSlug: "white",
          },
          {
            regionNameEn: "Drawer",
            regionNameAr: "الدرج",
            colorSlug: "blue",
          },
          {
            regionNameEn: "Handle",
            regionNameAr: "المقبض",
            colorSlug: "white",
          },
        ],
      },
      {
        sku: "ICA-DEV-ORG-MONOCHROME",
        combinationNameEn: "Monochrome",
        combinationNameAr: "أسود وأبيض",
        priceEgp: 400,
        mode: "made_to_order",
        isPaused: true,
        stockedQuantity: 0,
        prepMinDays: 1,
        prepMaxDays: 3,
        regions: [
          {
            regionNameEn: "Body",
            regionNameAr: "الجسم",
            colorSlug: "black",
          },
          {
            regionNameEn: "Drawer",
            regionNameAr: "الدرج",
            colorSlug: "white",
          },
          {
            regionNameEn: "Handle",
            regionNameAr: "المقبض",
            colorSlug: "black",
          },
        ],
      },
    ],
  },
]

export function getDistinctSwatchColorSlugs(
  variant: ReferenceVariantFixture
): string[] {
  const seen = new Set<string>()
  const result: string[] = []

  for (const region of variant.regions) {
    if (!seen.has(region.colorSlug)) {
      seen.add(region.colorSlug)
      result.push(region.colorSlug)
    }
  }

  return result
}

export function isVariantPurchasable(variant: ReferenceVariantFixture): boolean {
  if (variant.isPaused) {
    return false
  }

  if (variant.mode === "ready_to_ship") {
    return variant.stockedQuantity > 0
  }

  return true
}

export function isVariantMulticolor(variant: ReferenceVariantFixture): boolean {
  return getDistinctSwatchColorSlugs(variant).length >= 2
}
