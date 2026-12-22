"use client"

import { Button, Heading } from "@modules/common/components/ui"

import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import DiscountCode from "@modules/checkout/components/discount-code"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import { useLocale } from "@lib/i18n/locale-context"
import { useIcaCartReview } from "@modules/cart/components/ica-cart-review/context"

type SummaryProps = {
  cart: HttpTypes.StoreCart
}

function getCheckoutStep(cart: HttpTypes.StoreCart) {
  if (!cart?.shipping_address?.address_1 || !cart.email) {
    return "address"
  } else if (cart?.shipping_methods?.length === 0) {
    return "delivery"
  } else {
    return "payment"
  }
}

const Summary = ({ cart }: SummaryProps) => {
  const step = getCheckoutStep(cart)
  const { dictionary } = useLocale()
  const { review } = useIcaCartReview()
  const blocked = Boolean(review?.has_issues)

  return (
    <div className="flex flex-col gap-y-4">
      <Heading level="h2" className="text-[2rem] leading-[2.75rem]">
        {dictionary.cart.summary}
      </Heading>
      <DiscountCode cart={cart} />
      <Divider />
      <CartTotals totals={cart} />
      {blocked ? (
        <div className="flex flex-col gap-y-2">
          <p
            className="txt-small text-ui-fg-error"
            role="alert"
            data-testid="checkout-blocked"
          >
            {dictionary.cart.resolveIssues}
          </p>
          <Button className="w-full h-10" disabled data-testid="checkout-button">
            {dictionary.cart.goToCheckout}
          </Button>
        </div>
      ) : (
        <LocalizedClientLink
          href={"/checkout?step=" + step}
          data-testid="checkout-button"
        >
          <Button className="w-full h-10">{dictionary.cart.goToCheckout}</Button>
        </LocalizedClientLink>
      )}
    </div>
  )
}

export default Summary
