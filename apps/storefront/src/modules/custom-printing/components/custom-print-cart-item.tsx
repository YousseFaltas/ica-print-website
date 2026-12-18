"use client"

import { convertToLocale } from "@lib/util/money"
import CartItemSelect from "@modules/cart/components/cart-item-select"
import { Button, Table, Text, clx } from "@modules/common/components/ui"
import { useMockCart } from "@modules/custom-printing/context/mock-cart"
import type { MockCartItem } from "@modules/custom-printing/types"
import Thumbnail from "@modules/products/components/thumbnail"

export default function CustomPrintCartItem({
  item,
}: {
  item: MockCartItem
}) {
  const { updateQuantity, removeItem } = useMockCart()
  const quantity = item.configuration.quantity
  const maxQuantity = Math.max(10, quantity)

  return (
    <Table.Row
      className="w-full"
      data-testid="custom-print-cart-row"
      data-item-id={item.id}
    >
      <Table.Cell className="!pl-0 p-4 w-24">
        <div className="flex small:w-24 w-12">
          <Thumbnail
            thumbnail={null}
            size="square"
            alt="Custom 3D print placeholder"
          />
        </div>
      </Table.Cell>

      <Table.Cell className="text-left">
        <Text
          className="txt-medium-plus text-ui-fg-base"
          data-testid="custom-print-title"
        >
          Custom 3D Print
        </Text>
        <Text className="text-small-regular text-ui-fg-subtle">
          {item.fileName}
        </Text>
        <Text
          className="mt-1 text-small-regular text-ui-fg-muted"
          data-testid="custom-print-specs"
        >
          {item.materialName} · {item.colorName} · {item.qualityName} ·{" "}
          {item.configuration.infillPercent}% infill
        </Text>
      </Table.Cell>

      <Table.Cell>
        <div className="flex w-28 items-center gap-2">
          <Button
            type="button"
            variant="transparent"
            size="small"
            className="px-0 text-ui-fg-subtle hover:text-ui-fg-base"
            onClick={() => removeItem(item.id)}
            data-testid="custom-print-remove-button"
            aria-label="Remove custom print"
          >
            Remove
          </Button>
          <CartItemSelect
            value={quantity}
            onChange={(event) =>
              updateQuantity(item.id, parseInt(event.target.value, 10))
            }
            className="h-10 w-14 p-4"
            data-testid="custom-print-quantity-select"
          >
            {Array.from({ length: maxQuantity }, (_, index) => (
              <option value={index + 1} key={index + 1}>
                {index + 1}
              </option>
            ))}
          </CartItemSelect>
        </div>
      </Table.Cell>

      <Table.Cell className="hidden small:table-cell">
        <Text className="text-ui-fg-muted">
          {convertToLocale({
            amount: item.unitPrice,
            currency_code: item.currencyCode,
          })}
        </Text>
      </Table.Cell>

      <Table.Cell className="!pr-0 text-right">
        <Text
          className={clx("text-ui-fg-base")}
          data-testid="custom-print-line-total"
        >
          {convertToLocale({
            amount: item.totalPrice,
            currency_code: item.currencyCode,
          })}
        </Text>
      </Table.Cell>
    </Table.Row>
  )
}
