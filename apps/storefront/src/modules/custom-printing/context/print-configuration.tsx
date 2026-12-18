"use client"

import {
  clampInfillPercent,
  DEFAULT_COLOR_ID,
  DEFAULT_MATERIAL_ID,
  DEFAULT_QUALITY_ID,
  getColorById,
  getMaterialById,
  getQualityById,
  INFILL_CONFIG,
  resolveColorForMaterial,
} from "@modules/custom-printing/content/print-options"
import type { PrintConfiguration } from "@modules/custom-printing/types"
import type { ModelDimensionsMm } from "@modules/custom-printing/utils/load-stl-geometry"
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react"

type PrintConfigurationContextValue = {
  configuration: PrintConfiguration
  selectedColorHex: string
  setMaterialId: (materialId: string) => void
  setColorId: (colorId: string) => void
  setQualityId: (qualityId: string) => void
  setInfillPercent: (percent: number) => void
  setQuantity: (quantity: number) => void
  setDimensions: (dimensions: ModelDimensionsMm | null) => void
}

const defaultQuality = getQualityById(DEFAULT_QUALITY_ID)!

export function clampQuantity(value: number) {
  if (!Number.isFinite(value)) {
    return 1
  }

  return Math.max(1, Math.floor(value))
}

const initialConfiguration: PrintConfiguration = {
  materialId: DEFAULT_MATERIAL_ID,
  colorId: DEFAULT_COLOR_ID,
  qualityId: DEFAULT_QUALITY_ID,
  layerHeightMm: defaultQuality.layerHeightMm,
  infillPercent: INFILL_CONFIG.defaultPercent,
  quantity: 1,
  dimensions: null,
}

const PrintConfigurationContext =
  createContext<PrintConfigurationContextValue | null>(null)

export function PrintConfigurationProvider({
  children,
}: {
  children?: React.ReactNode
}) {
  const [configuration, setConfiguration] =
    useState<PrintConfiguration>(initialConfiguration)

  const setMaterialId = useCallback((materialId: string) => {
    const material = getMaterialById(materialId)
    if (!material?.available) {
      return
    }

    setConfiguration((prev) => {
      const nextColor = resolveColorForMaterial(materialId, prev.colorId)
      return {
        ...prev,
        materialId,
        colorId: nextColor.id,
      }
    })
  }, [])

  const setColorId = useCallback((colorId: string) => {
    setConfiguration((prev) => {
      const material = getMaterialById(prev.materialId)
      const color = getColorById(colorId)
      if (!material || !color?.available) {
        return prev
      }
      if (!material.supportedColorIds.includes(colorId)) {
        return prev
      }

      return {
        ...prev,
        colorId,
      }
    })
  }, [])

  const setQualityId = useCallback((qualityId: string) => {
    const quality = getQualityById(qualityId)
    if (!quality) {
      return
    }

    setConfiguration((prev) => ({
      ...prev,
      qualityId,
      layerHeightMm: quality.layerHeightMm,
    }))
  }, [])

  const setInfillPercent = useCallback((percent: number) => {
    setConfiguration((prev) => ({
      ...prev,
      infillPercent: clampInfillPercent(percent),
    }))
  }, [])

  const setQuantity = useCallback((quantity: number) => {
    setConfiguration((prev) => ({
      ...prev,
      quantity: clampQuantity(quantity),
    }))
  }, [])

  const setDimensions = useCallback((dimensions: ModelDimensionsMm | null) => {
    setConfiguration((prev) => ({
      ...prev,
      dimensions,
    }))
  }, [])

  const selectedColorHex = useMemo(() => {
    const selectedColor =
      getColorById(configuration.colorId) ?? getColorById(DEFAULT_COLOR_ID)!
    return selectedColor.hex
  }, [configuration.colorId])

  const value = useMemo<PrintConfigurationContextValue>(
    () => ({
      configuration,
      selectedColorHex,
      setMaterialId,
      setColorId,
      setQualityId,
      setInfillPercent,
      setQuantity,
      setDimensions,
    }),
    [
      configuration,
      selectedColorHex,
      setMaterialId,
      setColorId,
      setQualityId,
      setInfillPercent,
      setQuantity,
      setDimensions,
    ]
  )

  return (
    <PrintConfigurationContext.Provider value={value}>
      {children}
    </PrintConfigurationContext.Provider>
  )
}

export function usePrintConfiguration() {
  const context = useContext(PrintConfigurationContext)

  if (context === null) {
    throw new Error(
      "usePrintConfiguration must be used within a PrintConfigurationProvider"
    )
  }

  return context
}
