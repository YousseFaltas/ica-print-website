"use client"

import { useLocale } from "@lib/i18n/locale-context"
import { IcaPreparationSummary } from "@lib/data/ica-cart-review"
import { usePreparationText } from "@modules/common/components/ica-line-details"

const IcaPreparationSummaryView = ({
  preparation,
}: {
  preparation: IcaPreparationSummary | null | undefined
}) => {
  const { dictionary } = useLocale()
  const preparationText = usePreparationText()

  if (!preparation || (!preparation.has_made_to_order && !preparation.has_ready_to_ship)) {
    return null
  }

  const text = preparationText({
    fulfillment_mode: preparation.has_made_to_order
      ? "made_to_order"
      : "ready_to_ship",
    prep_min_days: preparation.prep_min_days,
    prep_max_days: preparation.prep_max_days,
    timing_confirmed_on_contact: preparation.timing_confirmed_on_contact,
  })

  return (
    <div
      className="flex flex-col gap-y-1 rounded-rounded bg-ui-bg-subtle p-3 text-start"
      data-testid="ica-preparation-summary"
    >
      <p className="txt-small-plus text-ui-fg-base">
        {dictionary.cart.preparationWindow}: {text}
      </p>
      {preparation.mixed && (
        <p className="txt-small text-ui-fg-subtle" data-testid="ica-mixed-cart-note">
          {dictionary.cart.mixedCart}
        </p>
      )}
    </div>
  )
}

export default IcaPreparationSummaryView
