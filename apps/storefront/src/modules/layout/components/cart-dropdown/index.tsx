"use client"

import {
  Popover,
  PopoverButton,
  PopoverPanel,
  Transition,
} from "@headlessui/react"
import { retrieveCart } from "@lib/data/cart"
import { CART_UPDATED_EVENT } from "@lib/util/cart-events"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useMockCart } from "@modules/custom-printing/context/mock-cart"
import { useIcaCartReview } from "@modules/cart/components/ica-cart-review/context"
import IcaLineDetails from "@modules/common/components/ica-line-details"
import { useLocale } from "@lib/i18n/locale-context"
import Thumbnail from "@modules/products/components/thumbnail"
import { usePathname } from "next/navigation"
import { Fragment, useEffect, useRef, useState } from "react"

const countItems = (cart?: HttpTypes.StoreCart | null) =>
  cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0

const CartDropdown = ({
  cart: serverCart,
}: {
  cart?: HttpTypes.StoreCart | null
}) => {
  // Statically rendered pages can't read the cart cookie, so the cart is loaded in the browser.
  const [clientCart, setClientCart] = useState<HttpTypes.StoreCart | null>(null)
  const cartState = serverCart ?? clientCart
  const { dictionary } = useLocale()
  const { lineFor } = useIcaCartReview()
  const { items: mockItems, removeItem: removeMockItem } = useMockCart()
  const [activeTimer, setActiveTimer] = useState<NodeJS.Timeout | undefined>(
    undefined
  )
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)

  const open = () => setCartDropdownOpen(true)
  const close = () => setCartDropdownOpen(false)

  const medusaItems = countItems(cartState)
  const mockQuantity = mockItems.reduce(
    (acc, item) => acc + item.configuration.quantity,
    0
  )
  const totalItems = medusaItems + mockQuantity
  const hasMedusaItems = Boolean(cartState?.items?.length)
  const hasMockItems = mockItems.length > 0
  const hasAnyItems = hasMedusaItems || hasMockItems

  const mockSubtotal = mockItems.reduce((acc, item) => acc + item.totalPrice, 0)
  const mockCurrency =
    mockItems[0]?.currencyCode ?? cartState?.currency_code ?? "usd"

  const subtotal = cartState?.subtotal ?? 0
  const itemRef = useRef<number>(totalItems || 0)

  useEffect(() => {
    if (serverCart) {
      return
    }

    let isInitialLoad = true
    const load = () =>
      retrieveCart()
        .then((cart) => {
          if (isInitialLoad) {
            // Don't auto-open the dropdown for items that were already in the cart.
            itemRef.current = countItems(cart) + mockQuantity
            isInitialLoad = false
          }
          setClientCart(cart)
        })
        .catch(() => {})

    load()
    window.addEventListener(CART_UPDATED_EVENT, load)
    return () => window.removeEventListener(CART_UPDATED_EVENT, load)
    // mockQuantity is only used to seed itemRef on first Medusa load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverCart])

  const timedOpen = () => {
    open()

    const timer = setTimeout(close, 5000)

    setActiveTimer(timer)
  }

  const openAndCancel = () => {
    if (activeTimer) {
      clearTimeout(activeTimer)
    }

    open()
  }

  // Clean up the timer when the component unmounts
  useEffect(() => {
    return () => {
      if (activeTimer) {
        clearTimeout(activeTimer)
      }
    }
  }, [activeTimer])

  const pathname = usePathname()

  // Open cart dropdown when item count changes (Medusa or mock print), except on /cart.
  useEffect(() => {
    if (itemRef.current !== totalItems && !pathname.includes("/cart")) {
      timedOpen()
    }
    itemRef.current = totalItems
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalItems, pathname])

  return (
    <div
      className="h-full z-50"
      onMouseEnter={openAndCancel}
      onMouseLeave={close}
    >
      <Popover className="relative h-full">
        <PopoverButton className="h-full">
          <LocalizedClientLink
            className="hover:text-ui-fg-base"
            href="/cart"
            data-testid="nav-cart-link"
          >{`${dictionary.nav.cart} (${totalItems})`}</LocalizedClientLink>
        </PopoverButton>
        <Transition
          show={cartDropdownOpen}
          as={Fragment}
          enter="transition ease-out duration-200"
          enterFrom="opacity-0 translate-y-1"
          enterTo="opacity-100 translate-y-0"
          leave="transition ease-in duration-150"
          leaveFrom="opacity-100 translate-y-0"
          leaveTo="opacity-0 translate-y-1"
        >
          <PopoverPanel
            static
            className="hidden small:block absolute top-[calc(100%+1px)] end-0 bg-white border-x border-b border-gray-200 w-[420px] text-ui-fg-base"
            data-testid="nav-cart-dropdown"
          >
            <div className="p-4 flex items-center justify-center">
              <h3 className="text-large-semi">{dictionary.cart.title}</h3>
            </div>
            {hasAnyItems ? (
              <>
                <div className="overflow-y-scroll max-h-[402px] px-4 grid grid-cols-1 gap-y-8 no-scrollbar p-px">
                  {hasMedusaItems
                    ? cartState!.items!
                        .sort((a, b) => {
                          return (a.created_at ?? "") > (b.created_at ?? "")
                            ? -1
                            : 1
                        })
                        .map((item) => (
                          <div
                            className="grid grid-cols-[122px_1fr] gap-x-4"
                            key={item.id}
                            data-testid="cart-item"
                          >
                            <LocalizedClientLink
                              href={`/products/${item.product_handle}`}
                              className="w-24"
                            >
                              <Thumbnail
                                thumbnail={
                                  lineFor(item.id)?.is_ica &&
                                  lineFor(item.id)?.thumbnail
                                    ? lineFor(item.id)?.thumbnail
                                    : item.thumbnail
                                }
                                images={
                                  lineFor(item.id)?.is_ica
                                    ? undefined
                                    : item.variant?.product?.images
                                }
                                size="square"
                              />
                            </LocalizedClientLink>
                            <div className="flex flex-col justify-between flex-1">
                              <div className="flex flex-col flex-1">
                                <div className="flex items-start justify-between">
                                  <div className="flex flex-col overflow-ellipsis whitespace-nowrap me-4 w-[180px]">
                                    <h3 className="text-base-regular overflow-hidden text-ellipsis">
                                      <LocalizedClientLink
                                        href={`/products/${item.product_handle}`}
                                        data-testid="product-link"
                                      >
                                        {item.title}
                                      </LocalizedClientLink>
                                    </h3>
                                    {lineFor(item.id)?.is_ica ? (
                                      <IcaLineDetails
                                        details={lineFor(item.id)!}
                                        compact
                                      />
                                    ) : (
                                      <LineItemOptions
                                        variant={item.variant}
                                        data-testid="cart-item-variant"
                                        data-value={item.variant}
                                      />
                                    )}
                                    <span
                                      data-testid="cart-item-quantity"
                                      data-value={item.quantity}
                                    >
                                      {dictionary.cart.quantity}: {item.quantity}
                                    </span>
                                  </div>
                                  <div className="flex justify-end">
                                    <LineItemPrice
                                      item={item}
                                      style="tight"
                                      currencyCode={cartState!.currency_code}
                                    />
                                  </div>
                                </div>
                              </div>
                              <DeleteButton
                                id={item.id}
                                className="mt-1"
                                data-testid="cart-item-remove-button"
                              >
                                {dictionary.cart.remove}
                              </DeleteButton>
                            </div>
                          </div>
                        ))
                    : null}

                  {mockItems.map((item) => (
                    <div
                      className="grid grid-cols-[122px_1fr] gap-x-4"
                      key={item.id}
                      data-testid="mock-cart-item"
                    >
                      <div className="w-24">
                        <Thumbnail
                          thumbnail={null}
                          size="square"
                          alt="Custom 3D print"
                        />
                      </div>
                      <div className="flex flex-col justify-between flex-1">
                        <div className="flex flex-col flex-1">
                          <div className="flex items-start justify-between">
                            <div className="flex flex-col overflow-ellipsis whitespace-nowrap me-4 w-[180px]">
                              <h3 className="text-base-regular overflow-hidden text-ellipsis">
                                Custom 3D Print
                              </h3>
                              <span className="inline-block txt-medium text-ui-fg-subtle w-full overflow-hidden text-ellipsis">
                                {item.fileName}
                              </span>
                              <span className="inline-block txt-medium text-ui-fg-subtle w-full overflow-hidden text-ellipsis">
                                {item.materialName} · {item.colorName} ·{" "}
                                {item.qualityName}
                              </span>
                              <span data-testid="mock-cart-item-quantity">
                                Quantity: {item.configuration.quantity}
                              </span>
                            </div>
                            <div className="flex justify-end text-small-regular">
                              {convertToLocale({
                                amount: item.totalPrice,
                                currency_code: item.currencyCode,
                              })}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="mt-1 flex gap-x-1 text-small-regular text-ui-fg-subtle hover:text-ui-fg-base cursor-pointer"
                          onClick={() => removeMockItem(item.id)}
                          data-testid="mock-cart-item-remove-button"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-4 flex flex-col gap-y-4 text-small-regular">
                  {hasMedusaItems ? (
                    <div className="flex items-center justify-between">
                      <span className="text-ui-fg-base font-semibold">
                        {dictionary.cart.subtotal}
                      </span>
                      <span
                        className="text-large-semi"
                        data-testid="cart-subtotal"
                        data-value={subtotal}
                      >
                        {convertToLocale({
                          amount: subtotal,
                          currency_code: cartState!.currency_code,
                        })}
                      </span>
                    </div>
                  ) : null}
                  {hasMockItems ? (
                    <div className="flex items-center justify-between">
                      <span className="text-ui-fg-base font-semibold">
                        Draft estimate{" "}
                        <span className="font-normal">(preview)</span>
                      </span>
                      <span
                        className="text-large-semi"
                        data-testid="mock-cart-subtotal"
                      >
                        {convertToLocale({
                          amount: mockSubtotal,
                          currency_code: mockCurrency,
                        })}
                      </span>
                    </div>
                  ) : null}
                  <LocalizedClientLink href="/cart" passHref>
                    <Button
                      className="w-full"
                      size="large"
                      data-testid="go-to-cart-button"
                    >
                      {dictionary.cart.goToCart}
                    </Button>
                  </LocalizedClientLink>
                </div>
              </>
            ) : (
              <div>
                <div className="flex py-16 flex-col gap-y-4 items-center justify-center">
                  <div className="bg-gray-900 text-small-regular flex items-center justify-center w-6 h-6 rounded-full text-white">
                    <span>0</span>
                  </div>
                  <span>{dictionary.cart.empty}</span>
                  <div>
                    <LocalizedClientLink href="/store">
                      <>
                        <span className="sr-only">Go to all products page</span>
                        <Button onClick={close}>{dictionary.cart.exploreProducts}</Button>
                      </>
                    </LocalizedClientLink>
                  </div>
                </div>
              </div>
            )}
          </PopoverPanel>
        </Transition>
      </Popover>
    </div>
  )
}

export default CartDropdown
