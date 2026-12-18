"use client"

import { convertToLocale } from "@lib/util/money"
import { Heading, Text } from "@modules/common/components/ui"
import type { MockQuoteResult } from "@modules/custom-printing/types"

export type QuoteStatus = "idle" | "loading" | "success" | "error"

export default function QuotationSummary({
  status,
  quote,
  quantity,
  errorMessage,
}: {
  status: QuoteStatus
  quote: MockQuoteResult | null
  quantity: number
  errorMessage?: string | null
}) {
  const isCalculating = status === "loading" || status === "idle"
  const showRows = Boolean(quote) || isCalculating || status === "success"

  return (
    <div className="flex flex-col gap-y-3" data-testid="quotation-summary">
      <div className="flex flex-col gap-y-1">
        <Heading level="h3" className="text-large-semi text-ui-fg-base">
          Estimate
        </Heading>
        <Text className="text-base-regular text-ui-fg-subtle">
          Mock frontend estimate only — not a production quote.
        </Text>
      </div>

      {status === "error" ? (
        <Text
          className="text-base-regular text-ui-fg-error"
          role="alert"
          data-testid="quotation-error"
        >
          {errorMessage ?? "Could not calculate an estimate."}
        </Text>
      ) : null}

      {showRows && status !== "error" ? (
        <dl className="flex flex-col gap-y-2 text-base-regular">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-ui-fg-subtle">Unit price</dt>
            <dd className="text-ui-fg-base" data-testid="quote-unit-price">
              {quote
                ? convertToLocale({
                    amount: quote.unitPrice,
                    currency_code: quote.currencyCode,
                  })
                : "—"}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-ui-fg-subtle">Quantity</dt>
            <dd className="text-ui-fg-base" data-testid="quote-quantity">
              {quantity}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 border-t border-ui-border-base pt-2">
            <dt className="text-large-semi text-ui-fg-base">Total</dt>
            <dd
              className="text-large-semi text-ui-fg-base"
              data-testid="quote-total-price"
            >
              {isCalculating
                ? "calculating"
                : quote
                  ? convertToLocale({
                      amount: quote.totalPrice,
                      currency_code: quote.currencyCode,
                    })
                  : "—"}
            </dd>
          </div>
        </dl>
      ) : null}
    </div>
  )
}
