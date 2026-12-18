export type PrintColor = {
  id: string
  name: string
  hex: string
  available: boolean
}

export type PrintMaterial = {
  id: string
  name: string
  description: string
  available: boolean
  supportedColorIds: string[]
}

export type PrintQuality = {
  id: string
  name: string
  layerHeightMm: number
  description: string
}

export type InfillConfig = {
  min: number
  max: number
  step: number
  defaultPercent: number
}

export type PrintConfiguration = {
  materialId: string
  colorId: string
  qualityId: string
  layerHeightMm: number
  infillPercent: number
  quantity: number
  dimensions: {
    width: number
    depth: number
    height: number
  } | null
}

export type MockCartItem = {
  id: string
  fileName: string
  fileSize: number
  configuration: PrintConfiguration
  colorName: string
  materialName: string
  qualityName: string
  unitPrice: number
  totalPrice: number
  currencyCode: string
}

export type MockQuoteResult = {
  unitPrice: number
  totalPrice: number
  currencyCode: string
}
