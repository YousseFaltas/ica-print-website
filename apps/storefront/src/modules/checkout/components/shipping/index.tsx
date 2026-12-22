"use client"
import { setShippingMethod } from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { CheckCircleSolid } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import ErrorMessage from "@modules/checkout/components/error-message"
import Divider from "@modules/common/components/divider"
import { Button, Heading, Text } from "@modules/common/components/ui"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { useLocale } from "@lib/i18n/locale-context"

type ShippingProps = {
  cart: HttpTypes.StoreCart
  availableShippingMethods: HttpTypes.StoreCartShippingOption[] | null
}

const Shipping: React.FC<ShippingProps> = ({
  cart,
  availableShippingMethods,
}) => {
  const { dictionary, locale } = useLocale()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const attempted = useRef<string | null>(null)

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "delivery"

  const shippingOptions = (availableShippingMethods ?? []).filter(
    (sm) =>
      (
        sm as unknown as {
          service_zone?: { fulfillment_set?: { type?: string } }
        }
      ).service_zone?.fulfillment_set?.type !== "pickup"
  )
  const selectedOption =
    shippingOptions.find(
      (option) => option.name === "Shipping arranged upon confirmation"
    ) ?? shippingOptions[0]

  const selectedMethod = cart.shipping_methods?.at(-1)
  const isSelected =
    Boolean(selectedOption) &&
    selectedMethod?.shipping_option_id === selectedOption?.id

  useEffect(() => {
    if (!isOpen || !selectedOption || !cart.shipping_address || isSelected) {
      return
    }
    if (attempted.current === selectedOption.id) {
      return
    }
    attempted.current = selectedOption.id
    setIsLoading(true)
    setShippingMethod({ cartId: cart.id, shippingMethodId: selectedOption.id })
      .catch((err) => setError(err.message))
      .finally(() => {
        setIsLoading(false)
        router.refresh()
      })
  }, [isOpen, selectedOption, cart.shipping_address, cart.id, isSelected, router])

  const handleEdit = () => {
    router.push(pathname + "?step=delivery", { scroll: false })
  }

  const handleSubmit = () => {
    router.push(pathname + "?step=payment", { scroll: false })
  }

  const optionLabel = (name?: string | null) =>
    !name || name === "Shipping arranged upon confirmation"
      ? dictionary.checkout.shippingArranged
      : name

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <Heading
          level="h2"
          className="flex flex-row text-3xl-regular gap-x-2 items-baseline"
        >
          {dictionary.checkout.delivery}
          {!isOpen && (cart.shipping_methods?.length ?? 0) > 0 && (
            <CheckCircleSolid />
          )}
        </Heading>
        {!isOpen &&
          cart?.shipping_address &&
          cart?.billing_address &&
          cart?.email && (
            <Text>
              <button
                onClick={handleEdit}
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
                data-testid="edit-delivery-button"
              >
                {dictionary.checkout.edit}
              </button>
            </Text>
          )}
      </div>
      {isOpen ? (
        <>
          <div className="grid">
            <div className="flex flex-col">
              <span className="font-medium txt-medium text-ui-fg-base">
                {dictionary.checkout.shippingMethod}
              </span>
            </div>
            <div data-testid="delivery-options-container" className="mt-4">
              {selectedOption && (
                <div
                  className="flex items-center justify-between text-small-regular py-4 border rounded-rounded px-4 small:px-8 mb-2 border-ui-border-interactive"
                  data-testid="delivery-option-radio"
                >
                  <div className="flex flex-col gap-y-1 text-start">
                    <span className="text-base-regular">
                      {optionLabel(selectedOption.name)}
                    </span>
                    <span className="text-small-regular text-ui-fg-subtle">
                      {dictionary.checkout.shippingArrangedText}
                    </span>
                  </div>
                  <span className="justify-self-end text-ui-fg-base whitespace-nowrap ps-4">
                    {convertToLocale({
                      amount: selectedOption.amount ?? 0,
                      currency_code: cart?.currency_code,
                      locale: locale === "ar" ? "ar-EG" : "en-EG",
                    })}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div>
            <ErrorMessage
              error={error}
              data-testid="delivery-option-error-message"
            />
            <Button
              size="large"
              className="mt"
              onClick={handleSubmit}
              isLoading={isLoading}
              disabled={!isSelected}
              data-testid="submit-delivery-option-button"
            >
              {dictionary.checkout.continueToPayment}
            </Button>
          </div>
        </>
      ) : (
        <div>
          <div className="text-small-regular">
            {cart && (cart.shipping_methods?.length ?? 0) > 0 && (
              <div className="flex flex-col text-start">
                <Text className="txt-medium-plus text-ui-fg-base mb-1">
                  {dictionary.checkout.method}
                </Text>
                <Text className="txt-medium text-ui-fg-subtle">
                  {optionLabel(cart.shipping_methods!.at(-1)!.name)}{" "}
                  {convertToLocale({
                    amount: cart.shipping_methods!.at(-1)!.amount!,
                    currency_code: cart?.currency_code,
                    locale: locale === "ar" ? "ar-EG" : "en-EG",
                  })}
                </Text>
              </div>
            )}
          </div>
        </div>
      )}
      <Divider className="mt-8" />
    </div>
  )
}

export default Shipping
