"use client"

import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Heading, Text } from "@modules/common/components/ui"

import Divider from "@modules/common/components/divider"
import { useLocale } from "@lib/i18n/locale-context"

type ShippingDetailsProps = {
  order: HttpTypes.StoreOrder
}

const ShippingDetails = ({ order }: ShippingDetailsProps) => {
  const { dictionary } = useLocale()
  const methodName = (order.shipping_methods?.[0] as { name?: string })?.name

  return (
    <div>
      <Heading level="h2" className="flex flex-row text-3xl-regular my-6">
        {dictionary.checkout.delivery}
      </Heading>
      <div className="flex flex-col gap-y-6 small:flex-row small:items-start small:gap-x-8">
        <div
          className="flex flex-col small:w-1/3 text-start"
          data-testid="shipping-address-summary"
        >
          <Text className="txt-medium-plus text-ui-fg-base mb-1">
            {dictionary.checkout.shippingAddressTitle}
          </Text>
          <Text className="txt-medium text-ui-fg-subtle">
            {order.shipping_address?.first_name}{" "}
            {order.shipping_address?.last_name}
          </Text>
          <Text className="txt-medium text-ui-fg-subtle">
            {order.shipping_address?.address_1}{" "}
            {order.shipping_address?.address_2}
          </Text>
          <Text className="txt-medium text-ui-fg-subtle">
            {[order.shipping_address?.postal_code, order.shipping_address?.city]
              .filter(Boolean)
              .join(", ")}
          </Text>
          <Text className="txt-medium text-ui-fg-subtle">
            {dictionary.checkout.country}
          </Text>
        </div>

        <div
          className="flex flex-col small:w-1/3 text-start"
          data-testid="shipping-contact-summary"
        >
          <Text className="txt-medium-plus text-ui-fg-base mb-1">
            {dictionary.checkout.contact}
          </Text>
          <Text className="txt-medium text-ui-fg-subtle">
            {order.shipping_address?.phone}
          </Text>
          <Text className="txt-medium text-ui-fg-subtle">{order.email}</Text>
        </div>

        <div
          className="flex flex-col small:w-1/3 text-start"
          data-testid="shipping-method-summary"
        >
          <Text className="txt-medium-plus text-ui-fg-base mb-1">
            {dictionary.checkout.method}
          </Text>
          <Text className="txt-medium text-ui-fg-subtle">
            {methodName === "Shipping arranged upon confirmation"
              ? dictionary.checkout.shippingArranged
              : methodName}{" "}
            (
            {convertToLocale({
              amount: order.shipping_methods?.[0]?.total ?? 0,
              currency_code: order.currency_code,
            })}
            )
          </Text>
          <Text className="txt-small text-ui-fg-subtle mt-1">
            {dictionary.checkout.shippingArrangedText}
          </Text>
        </div>
      </div>
      <Divider className="mt-8" />
    </div>
  )
}

export default ShippingDetails
