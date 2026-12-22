"use client"

import { HttpTypes } from "@medusajs/types"
import { readIcaPrintSnapshot } from "@lib/util/ica-print-snapshot"
import IcaPreparationSummaryView from "@modules/cart/components/ica-preparation-summary"

const IcaOrderPreparation = ({ order }: { order: HttpTypes.StoreOrder }) => {
  const snapshots = (order.items ?? [])
    .map((item) =>
      readIcaPrintSnapshot(item.metadata as Record<string, unknown> | null)
    )
    .filter((snapshot): snapshot is NonNullable<typeof snapshot> =>
      Boolean(snapshot)
    )

  if (!snapshots.length) {
    return null
  }

  const hasReady = snapshots.some(
    (snapshot) => snapshot.fulfillment_mode === "ready_to_ship"
  )
  const mto = snapshots.filter(
    (snapshot) => snapshot.fulfillment_mode === "made_to_order"
  )
  let minDays: number | null = null
  let maxDays: number | null = null
  for (const snapshot of mto) {
    if (
      snapshot.prep_max_days !== null &&
      (maxDays === null || snapshot.prep_max_days > maxDays)
    ) {
      maxDays = snapshot.prep_max_days
      minDays = snapshot.prep_min_days
    }
  }

  return (
    <IcaPreparationSummaryView
      preparation={{
        has_ready_to_ship: hasReady,
        has_made_to_order: mto.length > 0,
        mixed: hasReady && mto.length > 0,
        prep_min_days: minDays,
        prep_max_days: maxDays,
        timing_confirmed_on_contact: mto.some(
          (snapshot) => snapshot.timing_confirmed_on_contact
        ),
      }}
    />
  )
}

export default IcaOrderPreparation
