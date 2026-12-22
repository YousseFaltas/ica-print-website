"use client"

import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"
import { useLocale } from "@lib/i18n/locale-context"

type OrderDetailsProps = {
  order: HttpTypes.StoreOrder
  showStatus?: boolean
}

const OrderDetails = ({ order, showStatus }: OrderDetailsProps) => {
  const { dictionary, locale } = useLocale()
  const formatStatus = (str: string) => {
    const formatted = str.split("_").join(" ")

    return formatted.slice(0, 1).toUpperCase() + formatted.slice(1)
  }

  return (
    <div className="text-start">
      <Text>{dictionary.checkout.confirmationSent}</Text>
      <Text className="mt-2">
        {dictionary.checkout.email}:{" "}
        <span
          className="text-ui-fg-medium-plus font-semibold"
          data-testid="order-email"
        >
          {order.email}
        </span>
      </Text>
      <Text className="mt-2">
        {dictionary.checkout.orderDate}:{" "}
        <span data-testid="order-date">
          {new Date(order.created_at).toLocaleDateString(
            locale === "ar" ? "ar-EG" : "en-EG"
          )}
        </span>
      </Text>
      <Text className="mt-2 text-ui-fg-interactive">
        {dictionary.checkout.orderNumber}:{" "}
        <span data-testid="order-id">{order.display_id}</span>
      </Text>

      <div className="flex items-center text-compact-small gap-x-4 mt-4">
        {showStatus && (
          <>
            <Text>
              {dictionary.checkout.orderStatus}:{" "}
              <span className="text-ui-fg-subtle " data-testid="order-status">
                {formatStatus(order.fulfillment_status)}
              </span>
            </Text>
            <Text>
              {dictionary.checkout.paymentStatus}:{" "}
              <span
                className="text-ui-fg-subtle "
                data-testid="order-payment-status"
              >
                {formatStatus(order.payment_status)}
              </span>
            </Text>
          </>
        )}
      </div>
    </div>
  )
}

export default OrderDetails
