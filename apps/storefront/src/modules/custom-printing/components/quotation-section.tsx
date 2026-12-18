"use client"

import { usePrintConfiguration } from "@modules/custom-printing/context/print-configuration"
import type { MockQuoteResult } from "@modules/custom-printing/types"
import {
  MockQuoteError,
  requestMockQuote,
} from "@modules/custom-printing/utils/mock-quotation"
import { useEffect, useState } from "react"

import CustomPrintAddToCart from "./custom-print-add-to-cart"
import QuantitySelector from "./quantity-selector"
import QuotationSummary, { type QuoteStatus } from "./quotation-summary"

const QUOTE_DEBOUNCE_MS = 250

export default function QuotationSection({
  file,
  currencyCode,
}: {
  file: File
  currencyCode: string
}) {
  const { configuration } = usePrintConfiguration()
  const [status, setStatus] = useState<QuoteStatus>("idle")
  const [quote, setQuote] = useState<MockQuoteResult | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const {
    materialId,
    qualityId,
    infillPercent,
    quantity,
    dimensions,
  } = configuration

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      setStatus("loading")
      setErrorMessage(null)

      requestMockQuote({
        configuration: {
          ...configuration,
          materialId,
          qualityId,
          infillPercent,
          quantity,
          dimensions,
        },
        currencyCode,
      })
        .then((result) => {
          if (cancelled) {
            return
          }
          setQuote(result)
          setStatus("success")
        })
        .catch((err: unknown) => {
          if (cancelled) {
            return
          }
          setQuote(null)
          setStatus("error")
          setErrorMessage(
            err instanceof MockQuoteError
              ? err.message
              : "Could not calculate an estimate."
          )
        })
    }, QUOTE_DEBOUNCE_MS)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // Re-quote when pricing inputs change; full config is snapshotted in the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    materialId,
    qualityId,
    infillPercent,
    quantity,
    dimensions,
    currencyCode,
  ])

  // Keep Add to cart enabled with the last successful quote while a
  // recalculation is in flight (e.g. quantity change).
  const canAddToCart = quote !== null && status !== "error"

  return (
    <div
      className="flex flex-col gap-y-8 border-t border-ui-border-base pt-6"
      data-testid="quotation-section"
    >
      <QuantitySelector />
      <QuotationSummary
        status={status}
        quote={quote}
        quantity={quantity}
        errorMessage={errorMessage}
      />
      <CustomPrintAddToCart
        file={file}
        quote={quote}
        disabled={!canAddToCart}
      />
    </div>
  )
}
