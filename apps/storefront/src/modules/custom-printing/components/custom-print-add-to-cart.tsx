"use client"

import { Button } from "@modules/common/components/ui"
import {
  getColorById,
  getMaterialById,
  getQualityById,
} from "@modules/custom-printing/content/print-options"
import { useMockCart } from "@modules/custom-printing/context/mock-cart"
import { usePrintConfiguration } from "@modules/custom-printing/context/print-configuration"
import type { MockQuoteResult } from "@modules/custom-printing/types"
import { useState } from "react"

export default function CustomPrintAddToCart({
  file,
  quote,
  disabled,
}: {
  file: File
  quote: MockQuoteResult | null
  disabled?: boolean
}) {
  const { configuration } = usePrintConfiguration()
  const { addItem } = useMockCart()
  const [isAdding, setIsAdding] = useState(false)

  const canAdd = Boolean(quote) && !disabled && !isAdding

  async function handleAdd() {
    if (!quote || !canAdd) {
      return
    }

    setIsAdding(true)

    // Match PDP timing so the nav cart can open on the quantity change.
    await new Promise((resolve) => setTimeout(resolve, 200))

    const material = getMaterialById(configuration.materialId)
    const color = getColorById(configuration.colorId)
    const quality = getQualityById(configuration.qualityId)

    addItem({
      fileName: file.name,
      fileSize: file.size,
      configuration: { ...configuration },
      materialName: material?.name ?? configuration.materialId,
      colorName: color?.name ?? configuration.colorId,
      qualityName: quality?.name ?? configuration.qualityId,
      unitPrice: quote.unitPrice,
      totalPrice: quote.totalPrice,
      currencyCode: quote.currencyCode,
    })

    setIsAdding(false)
  }

  return (
    <Button
      type="button"
      variant="primary"
      className="h-10 w-full"
      disabled={!canAdd}
      isLoading={isAdding}
      onClick={handleAdd}
      data-testid="custom-print-add-to-cart"
    >
      Add to cart
    </Button>
  )
}
