"use client"

import { Table, Text, clx } from "@modules/common/components/ui"
import { updateLineItem } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import CartItemSelect from "@modules/cart/components/cart-item-select"
import ErrorMessage from "@modules/checkout/components/error-message"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LineItemUnitPrice from "@modules/common/components/line-item-unit-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Spinner from "@modules/common/icons/spinner"
import Thumbnail from "@modules/products/components/thumbnail"
import IcaLineDetails from "@modules/common/components/ica-line-details"
import IcaLineIssues from "@modules/cart/components/ica-line-issues"
import { useIcaCartReview } from "@modules/cart/components/ica-cart-review/context"
import { notifyCartUpdated } from "@lib/util/cart-events"
const MAX_LINE_ITEM_QUANTITY = 100
import { useLocale } from "@lib/i18n/locale-context"
import { useState } from "react"

type ItemProps = {
  item: HttpTypes.StoreCartLineItem
  type?: "full" | "preview"
  currencyCode: string
}

const Item = ({ item, type = "full", currencyCode }: ItemProps) => {
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { lineFor, refresh } = useIcaCartReview()
  const { dictionary } = useLocale()
  const reviewLine = lineFor(item.id)
  const isIca = Boolean(reviewLine?.is_ica)

  const changeQuantity = async (quantity: number) => {
    setError(null)
    setUpdating(true)

    await updateLineItem({
      lineId: item.id,
      quantity,
    })
      .then(() => {
        notifyCartUpdated()
        refresh()
      })
      .catch((err) => {
        setError(err.message)
      })
      .finally(() => {
        setUpdating(false)
      })
  }

  const limit =
    isIca && reviewLine?.quantity_limit && reviewLine.quantity_limit > 0
      ? reviewLine.quantity_limit
      : isIca
        ? Math.max(item.quantity, 1)
        : item.variant?.manage_inventory
          ? Math.max(
              1,
              Math.min(
                item.variant.inventory_quantity ?? MAX_LINE_ITEM_QUANTITY,
                MAX_LINE_ITEM_QUANTITY
              )
            )
          : MAX_LINE_ITEM_QUANTITY

  const optionCount = Math.max(limit, item.quantity)
  const thumbnail =
    isIca && reviewLine?.thumbnail ? reviewLine.thumbnail : item.thumbnail
  const variantQuery =
    isIca && item.variant_id ? `?v_id=${item.variant_id}` : ""

  return (
    <Table.Row className="w-full" data-testid="product-row">
      <Table.Cell className="!pl-0 p-4 w-24">
        <LocalizedClientLink
          href={`/products/${item.product_handle}${variantQuery}`}
          className={clx("flex", {
            "w-16": type === "preview",
            "small:w-24 w-12": type === "full",
          })}
        >
          <Thumbnail
            thumbnail={thumbnail}
            images={isIca ? undefined : item.variant?.product?.images}
            size="square"
          />
        </LocalizedClientLink>
      </Table.Cell>

      <Table.Cell className="text-left">
        <Text
          className="txt-medium-plus text-ui-fg-base"
          data-testid="product-title"
        >
          {item.product_title}
        </Text>
        {isIca && reviewLine ? (
          <IcaLineDetails details={reviewLine} compact={type === "preview"} />
        ) : (
          <LineItemOptions variant={item.variant} data-testid="product-variant" />
        )}
        {type === "preview" && (
          <Text className="txt-small text-ui-fg-subtle">
            {dictionary.cart.quantity}: {item.quantity}
          </Text>
        )}
        {reviewLine && (
          <IcaLineIssues line={reviewLine} productHandle={item.product_handle} />
        )}
      </Table.Cell>

      {type === "full" && (
        <Table.Cell>
          <div className="flex gap-2 items-center w-28">
            <DeleteButton id={item.id} data-testid="product-delete-button" />
            <CartItemSelect
              value={item.quantity}
              onChange={(value) => changeQuantity(parseInt(value.target.value))}
              className="w-14 h-10 p-4"
              data-testid="product-select-button"
            >
              {Array.from({ length: optionCount }, (_, i) => (
                <option
                  value={i + 1}
                  key={i + 1}
                  disabled={i + 1 > limit && i + 1 !== item.quantity}
                >
                  {i + 1}
                </option>
              ))}
            </CartItemSelect>
            {updating && <Spinner />}
          </div>
          {isIca && reviewLine?.quantity_limit ? (
            <Text className="txt-small text-ui-fg-subtle mt-1">
              {dictionary.cart.maximumQuantity}: {reviewLine.quantity_limit}
            </Text>
          ) : null}
          <ErrorMessage error={error} data-testid="product-error-message" />
        </Table.Cell>
      )}

      {type === "full" && (
        <Table.Cell className="hidden small:table-cell">
          <LineItemUnitPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </Table.Cell>
      )}

      <Table.Cell className="!pr-0">
        <span
          className={clx("!pr-0", {
            "flex flex-col items-end h-full justify-center": type === "preview",
          })}
        >
          {type === "preview" && (
            <span className="flex gap-x-1 ">
              <Text className="text-ui-fg-muted">{item.quantity}x </Text>
              <LineItemUnitPrice
                item={item}
                style="tight"
                currencyCode={currencyCode}
              />
            </span>
          )}
          <LineItemPrice
            item={item}
            style="tight"
            currencyCode={currencyCode}
          />
        </span>
      </Table.Cell>
    </Table.Row>
  )
}

export default Item
