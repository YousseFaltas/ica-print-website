"use client"

import { convertToLocale } from "@lib/util/money"
import { Heading, Table, Text } from "@modules/common/components/ui"
import { useMockCart } from "@modules/custom-printing/context/mock-cart"

import CustomPrintCartItem from "./custom-print-cart-item"

export default function CustomPrintCartSection() {
  const { items } = useMockCart()

  if (!items.length) {
    return null
  }

  const currencyCode = items[0]?.currencyCode ?? "usd"
  const draftSubtotal = items.reduce((sum, item) => sum + item.totalPrice, 0)

  return (
    <div
      className="flex flex-col gap-y-4"
      data-testid="custom-print-cart-section"
    >
      <div className="flex flex-col gap-y-1">
        <Heading level="h2" className="text-xl-regular text-ui-fg-base">
          Custom 3D prints (preview)
        </Heading>
        <Text className="text-base-regular text-ui-fg-subtle">
          Mock frontend estimates only — not included in Medusa checkout totals.
        </Text>
      </div>

      <Table>
        <Table.Header className="border-t-0">
          <Table.Row className="text-ui-fg-subtle txt-medium-plus">
            <Table.HeaderCell className="!pl-0">Item</Table.HeaderCell>
            <Table.HeaderCell></Table.HeaderCell>
            <Table.HeaderCell>Quantity</Table.HeaderCell>
            <Table.HeaderCell className="hidden small:table-cell">
              Price
            </Table.HeaderCell>
            <Table.HeaderCell className="!pr-0 text-right">
              Total
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {items.map((item) => (
            <CustomPrintCartItem key={item.id} item={item} />
          ))}
        </Table.Body>
      </Table>

      <div className="flex items-baseline justify-between gap-3 border-t border-ui-border-base pt-3">
        <Text className="text-base-regular text-ui-fg-subtle">
          Draft estimate subtotal
        </Text>
        <Text
          className="text-large-semi text-ui-fg-base"
          data-testid="custom-print-draft-subtotal"
        >
          {convertToLocale({
            amount: draftSubtotal,
            currency_code: currencyCode,
          })}
        </Text>
      </div>
    </div>
  )
}

export function CustomPrintCheckoutNote({
  hasMedusaItems,
}: {
  hasMedusaItems: boolean
}) {
  const { items } = useMockCart()

  if (!items.length) {
    return null
  }

  return (
    <div
      className="rounded-rounded border border-ui-border-base bg-ui-bg-subtle p-4"
      data-testid="custom-print-checkout-note"
    >
      <Text className="text-base-regular text-ui-fg-subtle">
        {hasMedusaItems
          ? "Custom 3D print drafts above are preview-only and will not be included when you go to checkout."
          : "Custom 3D print drafts cannot be checked out yet. Checkout opens once backend integration is available."}
      </Text>
    </div>
  )
}
