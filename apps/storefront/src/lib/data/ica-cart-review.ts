"use server"

import { sdk } from "@lib/config"
import { revalidateTag } from "next/cache"
import { getAuthHeaders, getCacheTag, getCartId } from "./cookies"
import type { IcaPrintSnapshot } from "@lib/util/ica-print-snapshot"

export type IcaCartLineIssue =
  | "price_changed"
  | "paused"
  | "unavailable"
  | "out_of_stock"
  | "quantity_exceeded"

export type IcaCartReviewLine = {
  line_item_id: string
  variant_id: string | null
  quantity: number
  product_title: string | null
  product_handle: string | null
  is_ica: boolean
  combination_name: string | null
  combination_name_ar: string | null
  regions: IcaPrintSnapshot["regions"]
  thumbnail: string | null
  fulfillment_mode: "ready_to_ship" | "made_to_order" | null
  prep_min_days: number | null
  prep_max_days: number | null
  timing_confirmed_on_contact: boolean
  quantity_limit: number | null
  purchasable: boolean
  quoted_unit_price: number | null
  current_unit_price: number | null
  line_unit_price: number | null
  issues: IcaCartLineIssue[]
}

export type IcaPreparationSummary = {
  has_ready_to_ship: boolean
  has_made_to_order: boolean
  mixed: boolean
  prep_min_days: number | null
  prep_max_days: number | null
  timing_confirmed_on_contact: boolean
}

export type IcaCartReview = {
  cart_id: string
  currency_code: string
  lines: IcaCartReviewLine[]
  preparation: IcaPreparationSummary
  has_issues: boolean
}

export async function getIcaCartReview(
  cartId?: string
): Promise<IcaCartReview | null> {
  const id = cartId || (await getCartId())
  if (!id) {
    return null
  }

  const headers = { ...(await getAuthHeaders()) }

  return sdk.client
    .fetch<IcaCartReview>(`/store/ica-catalog/carts/${id}/review`, {
      method: "GET",
      headers,
      cache: "no-store",
    })
    .catch(() => null)
}

export async function acceptIcaCartPrices(): Promise<IcaCartReview | null> {
  const id = await getCartId()
  if (!id) {
    return null
  }

  const headers = { ...(await getAuthHeaders()) }
  const review = await sdk.client
    .fetch<IcaCartReview>(`/store/ica-catalog/carts/${id}/accept-prices`, {
      method: "POST",
      headers,
    })
    .catch(() => null)

  const cartCacheTag = await getCacheTag("carts")
  if (cartCacheTag) {
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  return review
}
