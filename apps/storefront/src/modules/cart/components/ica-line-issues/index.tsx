"use client"

import { IcaCartReviewLine } from "@lib/data/ica-cart-review"
import { updateLineItem } from "@lib/data/cart"
import { useLocale } from "@lib/i18n/locale-context"
import { formatEgp } from "@lib/i18n/dictionaries"
import { notifyCartUpdated } from "@lib/util/cart-events"
import DeleteButton from "@modules/common/components/delete-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useState } from "react"
import { useIcaCartReview } from "../ica-cart-review/context"

const IcaLineIssues = ({
  line,
  productHandle,
}: {
  line: IcaCartReviewLine
  productHandle?: string | null
}) => {
  const { dictionary, locale } = useLocale()
  const { acceptPrices, accepting, refresh } = useIcaCartReview()
  const [updating, setUpdating] = useState(false)

  if (!line.issues.length) {
    return null
  }

  const handle = productHandle ?? line.product_handle
  const reselectHref = handle
    ? `/products/${handle}`
    : "/store"
  const unavailable = line.issues.some((issue) =>
    ["paused", "unavailable", "out_of_stock"].includes(issue)
  )

  const reduceQuantity = async () => {
    if (!line.quantity_limit) {
      return
    }
    setUpdating(true)
    await updateLineItem({
      lineId: line.line_item_id,
      quantity: line.quantity_limit,
    })
      .then(() => {
        notifyCartUpdated()
        refresh()
      })
      .finally(() => setUpdating(false))
  }

  return (
    <div
      className="mt-2 flex flex-col gap-y-2 rounded-rounded border border-ui-border-error bg-ui-bg-subtle p-3 text-start"
      role="alert"
      data-testid="ica-line-issues"
    >
      {line.issues.includes("price_changed") && (
        <div className="flex flex-col gap-y-2">
          <p className="txt-small text-ui-fg-base" data-testid="ica-price-change">
            {dictionary.cart.priceChanged}{" "}
            {formatEgp(line.quoted_unit_price ?? 0, locale)}{" "}
            {dictionary.cart.priceChangedTo}{" "}
            {formatEgp(line.current_unit_price ?? 0, locale)}.
          </p>
          <button
            type="button"
            className="min-h-11 w-fit rounded-rounded border border-ui-border-base bg-white px-3 txt-small-plus disabled:opacity-50"
            onClick={() => acceptPrices()}
            disabled={accepting}
            data-testid="ica-accept-price"
          >
            {dictionary.cart.acceptPrice}
          </button>
        </div>
      )}

      {line.issues.includes("paused") && (
        <p className="txt-small">{dictionary.cart.pausedLine}</p>
      )}
      {line.issues.includes("unavailable") && (
        <p className="txt-small">{dictionary.cart.unavailableLine}</p>
      )}
      {line.issues.includes("out_of_stock") && (
        <p className="txt-small">{dictionary.cart.outOfStockLine}</p>
      )}

      {unavailable && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <LocalizedClientLink
            href={reselectHref}
            className="inline-flex min-h-11 items-center txt-small-plus text-ui-fg-interactive underline"
            data-testid="ica-reselect"
          >
            {dictionary.cart.chooseAnother}
          </LocalizedClientLink>
          <DeleteButton
            id={line.line_item_id}
            className="min-h-11"
          >
            {dictionary.cart.remove}
          </DeleteButton>
        </div>
      )}

      {line.issues.includes("quantity_exceeded") && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="txt-small">
            {dictionary.cart.quantityExceeded} {line.quantity_limit ?? 0}
          </p>
          {(line.quantity_limit ?? 0) > 0 && (
            <button
              type="button"
              className="min-h-11 rounded-rounded border border-ui-border-base bg-white px-3 txt-small-plus disabled:opacity-50"
              onClick={reduceQuantity}
              disabled={updating}
              data-testid="ica-reduce-quantity"
            >
              {dictionary.cart.reduceQuantity}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default IcaLineIssues
