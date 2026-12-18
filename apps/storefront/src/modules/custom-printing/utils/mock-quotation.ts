import {
  getMockInfillFactor,
  MOCK_MATERIAL_BASE_PRICE,
  MOCK_QUALITY_FACTOR,
  MOCK_QUOTE_DELAY_MS,
} from "@modules/custom-printing/content/mock-pricing"
import {
  getMaterialById,
  getQualityById,
} from "@modules/custom-printing/content/print-options"
import type { MockQuoteResult, PrintConfiguration } from "@modules/custom-printing/types"

export class MockQuoteError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "MockQuoteError"
  }
}

export function getMockUnitPrice(input: {
  materialId: string
  qualityId: string
  infillPercent: number
}) {
  const material = getMaterialById(input.materialId)
  const quality = getQualityById(input.qualityId)

  if (!material?.available || !quality) {
    throw new MockQuoteError("This print configuration is not available.")
  }

  const base = MOCK_MATERIAL_BASE_PRICE[input.materialId]
  const qualityFactor = MOCK_QUALITY_FACTOR[input.qualityId]

  if (base == null || qualityFactor == null) {
    throw new MockQuoteError("No mock price is defined for this configuration.")
  }

  const unit =
    base * qualityFactor * getMockInfillFactor(input.infillPercent)

  return Math.round(unit * 100) / 100
}

export type RequestMockQuoteInput = {
  configuration: PrintConfiguration
  currencyCode: string
}

/**
 * Async mock quotation adapter — simulates a brief quote request.
 * Does not call Medusa or compute real material usage.
 */
export async function requestMockQuote(
  input: RequestMockQuoteInput
): Promise<MockQuoteResult> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_QUOTE_DELAY_MS))

  const { configuration, currencyCode } = input

  if (!configuration.dimensions) {
    throw new MockQuoteError(
      "Load a valid model preview before requesting an estimate."
    )
  }

  const quantity = Math.max(1, Math.floor(configuration.quantity))
  const unitPrice = getMockUnitPrice({
    materialId: configuration.materialId,
    qualityId: configuration.qualityId,
    infillPercent: configuration.infillPercent,
  })

  return {
    unitPrice,
    totalPrice: Math.round(unitPrice * quantity * 100) / 100,
    currencyCode,
  }
}
