export type IcaSnapshotColor = {
  id: string
  name: string
  name_ar: string | null
  hex: string | null
  swatch_image_url: string | null
  fallback_hex: string | null
}

export type IcaSnapshotRegion = {
  region_name: string
  region_name_ar: string | null
  rank: number
  color: IcaSnapshotColor
}

export type IcaPrintSnapshot = {
  version: 1
  variant_id: string
  sku: string | null
  product_id: string
  product_title: string | null
  product_handle: string | null
  combination_name: string
  combination_name_ar: string | null
  regions: IcaSnapshotRegion[]
  fulfillment_mode: "ready_to_ship" | "made_to_order"
  prep_min_days: number | null
  prep_max_days: number | null
  max_mto_quantity: number | null
  timing_confirmed_on_contact: boolean
  thumbnail: string | null
  unit_price: number | null
  quantity: number
  currency_code: "egp"
}

export function readIcaPrintSnapshot(
  metadata: Record<string, unknown> | null | undefined
): IcaPrintSnapshot | null {
  const value = metadata?.ica_print_snapshot
  if (!value || typeof value !== "object") {
    return null
  }
  const snapshot = value as Partial<IcaPrintSnapshot>
  if (
    typeof snapshot.variant_id !== "string" ||
    !Array.isArray(snapshot.regions)
  ) {
    return null
  }
  return snapshot as IcaPrintSnapshot
}
