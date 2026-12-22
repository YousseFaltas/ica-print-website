"use client"

import { Button } from "@modules/common/components/ui"
import { useMemo } from "react"

import Thumbnail from "@modules/products/components/thumbnail"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { readIcaPrintSnapshot } from "@lib/util/ica-print-snapshot"
import { useLocale } from "@lib/i18n/locale-context"
import { localizedText } from "@lib/i18n/dictionaries"

type OrderCardProps = {
  order: HttpTypes.StoreOrder
}

const OrderCard = ({ order }: OrderCardProps) => {
  const { dictionary, locale } = useLocale()
  const numberOfLines = useMemo(() => {
    return (
      order.items?.reduce((acc, item) => {
        return acc + item.quantity
      }, 0) ?? 0
    )
  }, [order])

  const numberOfProducts = useMemo(() => {
    return order.items?.length ?? 0
  }, [order])

  return (
    <div className="bg-white flex flex-col" data-testid="order-card">
      <div className="uppercase text-large-semi mb-1">
        #<span data-testid="order-display-id">{order.display_id}</span>
      </div>
      <div className="flex items-center divide-x divide-gray-200 text-small-regular text-ui-fg-base">
        <span className="px-2 first:ps-0" data-testid="order-created-at">
          {new Date(order.created_at).toLocaleDateString(
            locale === "ar" ? "ar-EG" : "en-EG"
          )}
        </span>
        <span className="px-2" data-testid="order-amount">
          {convertToLocale({
            amount: order.total,
            currency_code: order.currency_code,
          })}
        </span>
        <span className="px-2">{`${numberOfLines} ${
          numberOfLines > 1 ? dictionary.checkout.items : dictionary.checkout.item
        }`}</span>
      </div>
      <div className="grid grid-cols-2 small:grid-cols-4 gap-4 my-4">
        {order.items?.slice(0, 3).map((i) => {
          const snapshot = readIcaPrintSnapshot(
            i.metadata as Record<string, unknown> | null
          )
          return (
            <div
              key={i.id}
              className="flex flex-col gap-y-2"
              data-testid="order-item"
            >
              <Thumbnail
                thumbnail={snapshot?.thumbnail ?? i.thumbnail}
                images={[]}
                size="full"
              />
              <div className="flex flex-col text-small-regular text-ui-fg-base text-start">
                <span>
                  <span
                    className="text-ui-fg-base font-semibold"
                    data-testid="item-title"
                  >
                    {snapshot?.product_title ?? i.title}
                  </span>
                  <span className="ms-2">x</span>
                  <span data-testid="item-quantity">{i.quantity}</span>
                </span>
                {snapshot && (
                  <span
                    className="text-ui-fg-subtle"
                    data-testid="item-combination"
                  >
                    {localizedText(
                      locale,
                      snapshot.combination_name,
                      snapshot.combination_name_ar
                    )}
                    {" · "}
                    {[...snapshot.regions]
                      .sort((a, b) => a.rank - b.rank)
                      .map(
                        (region) =>
                          `${localizedText(
                            locale,
                            region.region_name,
                            region.region_name_ar
                          )}: ${localizedText(
                            locale,
                            region.color.name,
                            region.color.name_ar
                          )}`
                      )
                      .join(", ")}
                  </span>
                )}
              </div>
            </div>
          )
        })}
        {numberOfProducts > 4 && (
          <div className="w-full h-full flex flex-col items-center justify-center">
            <span className="text-small-regular text-ui-fg-base">
              + {numberOfLines - 4}
            </span>
          </div>
        )}
      </div>
      <div className="flex justify-end">
        <LocalizedClientLink href={`/account/orders/details/${order.id}`}>
          <Button data-testid="order-details-link" variant="secondary">
            {dictionary.checkout.seeDetails}
          </Button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default OrderCard
