import type {
  InfillConfig,
  PrintColor,
  PrintMaterial,
  PrintQuality,
} from "@modules/custom-printing/types"

export const PRINT_COLORS: PrintColor[] = [
  { id: "black", name: "Black", hex: "#1a1a1a", available: true },
  { id: "white", name: "White", hex: "#f5f5f5", available: true },
  { id: "grey", name: "Grey", hex: "#9ca3af", available: true },
  { id: "red", name: "Red", hex: "#dc2626", available: true },
  { id: "blue", name: "Blue", hex: "#2563eb", available: true },
  { id: "green", name: "Green", hex: "#16a34a", available: true },
  { id: "yellow", name: "Yellow", hex: "#eab308", available: true },
  { id: "orange", name: "Orange", hex: "#ea580c", available: true },
  { id: "purple", name: "Purple", hex: "#7c3aed", available: true },
  { id: "pink", name: "Pink", hex: "#ec4899", available: true },
  { id: "light-pink", name: "Light Pink", hex: "#f9a8d4", available: true },
  { id: "brown", name: "Brown", hex: "#92400e", available: true },
  { id: "gold", name: "Gold", hex: "#d4a017", available: false },
  { id: "silver", name: "Silver", hex: "#c0c0c0", available: true },
  { id: "beige", name: "Beige", hex: "#d6c6a8", available: true },
  { id: "ivory", name: "Ivory", hex: "#fffff0", available: true },
  { id: "mint", name: "Mint", hex: "#98d8c8", available: true },
  { id: "sky-blue", name: "Sky Blue", hex: "#7dd3fc", available: true },
]

const ALL_COLOR_IDS = PRINT_COLORS.map((color) => color.id)

export const PRINT_MATERIALS: PrintMaterial[] = [
  {
    id: "pla",
    name: "PLA",
    description: "Easy to print, rigid, and suitable for most everyday parts.",
    available: true,
    supportedColorIds: ALL_COLOR_IDS,
  },
  {
    id: "petg",
    name: "PETG",
    description: "Tougher and more heat-resistant than PLA for functional parts.",
    available: true,
    supportedColorIds: [
      "black",
      "white",
      "grey",
      "red",
      "blue",
      "green",
      "orange",
      "purple",
      "brown",
      "silver",
      "beige",
      "sky-blue",
    ],
  },
  {
    id: "abs",
    name: "ABS",
    description: "Durable engineering plastic for parts that need more strength.",
    available: true,
    supportedColorIds: [
      "black",
      "white",
      "grey",
      "red",
      "blue",
      "yellow",
      "orange",
      "brown",
      "silver",
    ],
  },
  {
    id: "tpu",
    name: "TPU",
    description: "Flexible filament for soft, bendable, or impact-absorbing parts.",
    available: true,
    supportedColorIds: [
      "black",
      "white",
      "grey",
      "red",
      "blue",
      "green",
      "yellow",
      "orange",
      "pink",
      "mint",
    ],
  },
]

export const PRINT_QUALITIES: PrintQuality[] = [
  {
    id: "draft",
    name: "Draft",
    layerHeightMm: 0.28,
    description: "Faster prints with more visible layer lines.",
  },
  {
    id: "standard",
    name: "Standard",
    layerHeightMm: 0.2,
    description: "Balanced detail and print time for most models.",
  },
  {
    id: "high",
    name: "High",
    layerHeightMm: 0.16,
    description: "Finer detail with smoother surfaces.",
  },
  {
    id: "fine",
    name: "Fine",
    layerHeightMm: 0.12,
    description: "Highest detail; takes the longest to print.",
  },
]

export const INFILL_CONFIG: InfillConfig = {
  min: 10,
  max: 100,
  step: 5,
  defaultPercent: 20,
}

export const DEFAULT_MATERIAL_ID = "pla"
export const DEFAULT_COLOR_ID = "black"
export const DEFAULT_QUALITY_ID = "standard"

export function getMaterialById(id: string) {
  return PRINT_MATERIALS.find((material) => material.id === id)
}

export function getColorById(id: string) {
  return PRINT_COLORS.find((color) => color.id === id)
}

export function getQualityById(id: string) {
  return PRINT_QUALITIES.find((quality) => quality.id === id)
}

export function colorsForMaterial(materialId: string) {
  const material = getMaterialById(materialId)
  if (!material) {
    return []
  }

  return PRINT_COLORS.filter((color) =>
    material.supportedColorIds.includes(color.id)
  )
}

/** Prefer Black when supported and available; otherwise first available supported color. */
export function resolveColorForMaterial(
  materialId: string,
  preferredColorId?: string
) {
  const supported = colorsForMaterial(materialId)
  const available = supported.filter((color) => color.available)

  if (preferredColorId) {
    const preferred = available.find((color) => color.id === preferredColorId)
    if (preferred) {
      return preferred
    }
  }

  const black = available.find((color) => color.id === DEFAULT_COLOR_ID)
  if (black) {
    return black
  }

  return available[0] ?? supported[0] ?? getColorById(DEFAULT_COLOR_ID)!
}

export function clampInfillPercent(value: number) {
  const { min, max, step } = INFILL_CONFIG
  const clamped = Math.min(max, Math.max(min, value))
  const stepsFromMin = Math.round((clamped - min) / step)
  return min + stepsFromMin * step
}
