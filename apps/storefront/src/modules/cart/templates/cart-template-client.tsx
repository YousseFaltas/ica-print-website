"use client"

import { HttpTypes } from "@medusajs/types"
import { Heading } from "@modules/common/components/ui"
import Divider from "@modules/common/components/divider"
import CustomPrintCartSection, {
  CustomPrintCheckoutNote,
} from "@modules/custom-printing/components/custom-print-cart-section"
import { useMockCart } from "@modules/custom-printing/context/mock-cart"

import EmptyCartMessage from "../components/empty-cart-message"
import SignInPrompt from "../components/sign-in-prompt"
import ItemsTemplate from "./items"
import Summary from "./summary"

export default function CartTemplateClient({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) {
  const { items: mockItems } = useMockCart()
  const hasMedusaItems = Boolean(cart?.items?.length)
  const hasMockItems = mockItems.length > 0
  const hasAnyItems = hasMedusaItems || hasMockItems

  if (!hasAnyItems) {
    return (
      <div>
        <EmptyCartMessage />
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-x-40 small:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-y-6 bg-white py-6">
        {!customer && (
          <>
            <SignInPrompt />
            <Divider />
          </>
        )}
        {hasMedusaItems && cart ? <ItemsTemplate cart={cart} /> : null}
        {!hasMedusaItems && hasMockItems ? (
          <Heading className="text-[2rem] leading-[2.75rem]">Cart</Heading>
        ) : null}
        {hasMedusaItems && hasMockItems ? <Divider /> : null}
        {hasMockItems ? <CustomPrintCartSection /> : null}
      </div>

      <div className="relative">
        <div className="sticky top-12 flex flex-col gap-y-8">
          {hasMedusaItems && cart?.region ? (
            <div className="bg-white py-6">
              <Summary cart={cart} />
            </div>
          ) : null}
          {hasMockItems ? (
            <CustomPrintCheckoutNote hasMedusaItems={hasMedusaItems} />
          ) : null}
        </div>
      </div>
    </div>
  )
}
