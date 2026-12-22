"use client"

import { useLocale } from "@lib/i18n/locale-context"
import { localizedText } from "@lib/i18n/dictionaries"
import { IcaSnapshotRegion } from "@lib/util/ica-print-snapshot"
import { Text } from "@modules/common/components/ui"

export type IcaLineDetailsData = {
  combination_name: string | null
  combination_name_ar: string | null
  regions: IcaSnapshotRegion[]
  fulfillment_mode: "ready_to_ship" | "made_to_order" | null
  prep_min_days: number | null
  prep_max_days: number | null
  timing_confirmed_on_contact: boolean
}

export function usePreparationText() {
  const { dictionary } = useLocale()

  return (line: {
    fulfillment_mode: "ready_to_ship" | "made_to_order" | null
    prep_min_days: number | null
    prep_max_days: number | null
    timing_confirmed_on_contact: boolean
  }) => {
    if (line.timing_confirmed_on_contact) {
      return dictionary.cart.timingConfirmed
    }
    if (line.fulfillment_mode === "ready_to_ship") {
      return dictionary.cart.readyToShip
    }
    if (line.fulfillment_mode === "made_to_order") {
      if (line.prep_min_days !== null && line.prep_max_days !== null) {
        const range =
          line.prep_min_days === line.prep_max_days
            ? `${line.prep_min_days}`
            : `${line.prep_min_days}–${line.prep_max_days}`
        return `${dictionary.cart.madeToOrder}, ${range} ${dictionary.cart.businessDays}`
      }
      return dictionary.cart.madeToOrder
    }
    return ""
  }
}

const ColorDot = ({
  color,
}: {
  color: IcaSnapshotRegion["color"]
}) => {
  if (color.swatch_image_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={color.swatch_image_url}
        alt=""
        className="inline-block h-3.5 w-3.5 rounded-full border border-ui-border-base object-cover"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="inline-block h-3.5 w-3.5 rounded-full border border-ui-border-base"
      style={{
        backgroundColor: color.hex ?? color.fallback_hex ?? "#e5e7eb",
      }}
    />
  )
}

const IcaLineDetails = ({
  details,
  compact = false,
}: {
  details: IcaLineDetailsData
  compact?: boolean
}) => {
  const { dictionary, locale } = useLocale()
  const preparationText = usePreparationText()
  const regions = [...details.regions].sort((a, b) => a.rank - b.rank)
  const preparation = preparationText(details)

  return (
    <div
      className="flex flex-col gap-y-1 text-start"
      data-testid="ica-line-details"
    >
      {details.combination_name ? (
        <Text
          className="txt-medium text-ui-fg-base"
          data-testid="ica-line-combination"
        >
          <span className="text-ui-fg-subtle">
            {dictionary.cart.combination}:{" "}
          </span>
          {localizedText(
            locale,
            details.combination_name,
            details.combination_name_ar
          )}
        </Text>
      ) : null}

      {regions.length > 0 && (
        <ul
          className={compact ? "flex flex-col gap-y-0.5" : "flex flex-col gap-y-1"}
          data-testid="ica-line-regions"
        >
          {regions.map((region, index) => (
            <li
              key={`${region.region_name}-${index}`}
              className="flex items-center gap-x-2 txt-small text-ui-fg-subtle"
            >
              <ColorDot color={region.color} />
              <span>
                {localizedText(locale, region.region_name, region.region_name_ar)}
                :{" "}
                {localizedText(locale, region.color.name, region.color.name_ar)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {preparation ? (
        <Text
          className="txt-small text-ui-fg-subtle"
          data-testid="ica-line-preparation"
        >
          {dictionary.cart.preparation}: {preparation}
        </Text>
      ) : null}
    </div>
  )
}

export default IcaLineDetails
