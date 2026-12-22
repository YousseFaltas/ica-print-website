"use client"

import { Dialog, Transition } from "@headlessui/react"
import { Button, clx } from "@modules/common/components/ui"
import React, { Fragment } from "react"

import useToggleState from "@lib/hooks/use-toggle-state"
import { localizedText } from "@lib/i18n/dictionaries"
import { useLocale } from "@lib/i18n/locale-context"
import ChevronDown from "@modules/common/icons/chevron-down"
import X from "@modules/common/icons/x"
import QuantitySelector from "../ica-selection/quantity"
import { useIcaSelection } from "../ica-selection/context"
import { CombinationSwatches } from "../ica-swatch"
import { ADD_TO_CART_FORM_ID, useAvailabilityText } from "./index"

type MobileActionsProps = {
  show: boolean
  buttonLabel: string
  canAdd: boolean
  onAddToCart: () => void
  priceLabel: string
}

const MobileActions: React.FC<MobileActionsProps> = ({
  show,
  buttonLabel,
  canAdd,
  priceLabel,
}) => {
  const { state, open, close } = useToggleState()
  const { locale, dictionary } = useLocale()
  const { product, combinations, selectedCombination, isAdding } =
    useIcaSelection()
  const availabilityText = useAvailabilityText()
  const hasSelector = combinations.length > 1
  const selectedName = selectedCombination
    ? localizedText(
        locale,
        selectedCombination.combination_name,
        selectedCombination.combination_name_ar
      )
    : dictionary.product.selectOptions

  return (
    <>
      <div
        className={clx("lg:hidden inset-x-0 bottom-0 fixed z-50", {
          "pointer-events-none": !show,
        })}
      >
        <Transition
          as={Fragment}
          show={show}
          enter="ease-in-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-300"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div
            className="bg-white flex flex-col gap-y-3 justify-center items-center text-large-regular px-4 pt-4 w-full border-t border-gray-200"
            style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
            data-testid="mobile-actions"
          >
            <div className="flex items-center gap-x-2">
              <span data-testid="mobile-title">{product.title}</span>
              <span>—</span>
              <span data-testid="mobile-price">{priceLabel}</span>
            </div>
            <div
              className={clx("grid grid-cols-2 w-full gap-x-4", {
                "!grid-cols-1": !hasSelector,
              })}
            >
              {hasSelector && (
                <Button
                  type="button"
                  onClick={open}
                  variant="secondary"
                  className="w-full min-h-11"
                  data-testid="mobile-actions-button"
                >
                  <div className="flex items-center justify-between w-full gap-x-2">
                    <span className="truncate">{selectedName}</span>
                    <ChevronDown />
                  </div>
                </Button>
              )}
              <Button
                type="submit"
                form={ADD_TO_CART_FORM_ID}
                disabled={!canAdd || isAdding}
                className="w-full min-h-11"
                data-testid="mobile-cart-button"
              >
                {buttonLabel}
              </Button>
            </div>
          </div>
        </Transition>
      </div>
      <Transition appear show={state} as={Fragment}>
        <Dialog as="div" className="relative z-[75]" onClose={close}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-gray-700 bg-opacity-75 backdrop-blur-sm" />
          </Transition.Child>

          <div className="fixed bottom-0 inset-x-0">
            <div className="flex min-h-full h-full items-center justify-center text-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0"
                enterTo="opacity-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                <Dialog.Panel
                  className="w-full max-h-[85vh] overflow-y-auto transform text-start flex flex-col gap-y-3 bg-white"
                  style={{
                    paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
                  }}
                  data-testid="mobile-actions-modal"
                >
                  <div className="w-full flex justify-end pe-4 pt-2">
                    <button
                      type="button"
                      onClick={close}
                      className="bg-white w-12 h-12 rounded-full text-ui-fg-base flex justify-center items-center"
                      data-testid="close-modal-button"
                      aria-label={dictionary.product.close}
                    >
                      <X />
                    </button>
                  </div>
                  <div className="px-6 pb-6 flex flex-col gap-y-5">
                    <CombinationSwatches
                      name="mobile_variant_id"
                      idPrefix="mobile-combination"
                      disabled={isAdding}
                    />
                    <p className="text-small-regular" data-testid="mobile-modal-price">
                      {priceLabel}
                    </p>
                    <p className="text-small-regular text-ui-fg-subtle">
                      {availabilityText}
                    </p>
                    <QuantitySelector id="mobile-quantity" submit={false} />
                    <Button
                      type="submit"
                      form={ADD_TO_CART_FORM_ID}
                      disabled={!canAdd || isAdding}
                      className="w-full min-h-11"
                      onClick={close}
                      data-testid="mobile-modal-cart-button"
                    >
                      {buttonLabel}
                    </Button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  )
}

export default MobileActions
