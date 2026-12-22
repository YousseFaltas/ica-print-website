"use client"

import { addToCart } from "@lib/data/cart"
import { useIntersection } from "@lib/hooks/use-in-view"
import { formatEgp, localizedText } from "@lib/i18n/dictionaries"
import { useLocale } from "@lib/i18n/locale-context"
import { notifyCartUpdated } from "@lib/util/cart-events"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import { FormEvent, useRef } from "react"
import { useParams } from "next/navigation"
import QuantitySelector from "../ica-selection/quantity"
import { useIcaSelection } from "../ica-selection/context"
import { CombinationSwatches } from "../ica-swatch"
import MobileActions from "./mobile-actions"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

export const ADD_TO_CART_FORM_ID = "ica-add-to-cart"

export function usePriceLabel() {
  const { locale, dictionary } = useLocale()
  const { selectedVariant, selectedCombination, lowestPurchasablePrice } =
    useIcaSelection()

  if (selectedCombination) {
    const amount = selectedVariant?.calculated_price?.calculated_amount
    return typeof amount === "number" ? formatEgp(amount, locale) : ""
  }

  if (lowestPurchasablePrice === null) {
    return ""
  }

  return `${dictionary.product.from} ${formatEgp(lowestPurchasablePrice, locale)}`
}

export function useAvailabilityText() {
  const { dictionary } = useLocale()
  const { selectedCombination, combinations, hasPurchasableCombination } =
    useIcaSelection()
  const labels = dictionary.product

  if (!hasPurchasableCombination) {
    const reasons = new Set(
      combinations.map((combination) => combination.availability.reason)
    )
    if (reasons.size === 1 && reasons.has("paused")) {
      return labels.pausedExplanation
    }
    if (reasons.size === 1 && reasons.has("out_of_stock")) {
      return labels.outOfStockExplanation
    }
    if (reasons.size === 1 && reasons.has("inactive_product")) {
      return labels.inactiveExplanation
    }
    return labels.noneAvailable
  }

  if (!selectedCombination) {
    return labels.selectCombination
  }

  const availability = selectedCombination.availability
  if (!availability.purchasable) {
    if (availability.reason === "paused") return labels.pausedExplanation
    if (availability.reason === "out_of_stock") return labels.outOfStockExplanation
    return labels.inactiveExplanation
  }

  if (availability.mode === "ready_to_ship") {
    const stock = availability.available_stock
    return typeof stock === "number"
      ? `${labels.inStock}: ${stock} ${labels.available}`
      : labels.inStock
  }

  return labels.madeToOrder
}

export function preparationText(
  min: number | null | undefined,
  max: number | null | undefined,
  businessDays: string
) {
  if (min == null && max == null) {
    return null
  }
  if (min != null && max != null && min !== max) {
    return `${min}–${max} ${businessDays}`
  }
  return `${min ?? max} ${businessDays}`
}

export function PurchaseSummary() {
  const { locale, dictionary } = useLocale()
  const { details, selectedCombination, combinations } = useIcaSelection()
  const labels = dictionary.product
  const spec = details?.print_spec
  const availabilitySource =
    selectedCombination ??
    (combinations.length === 1 ? combinations[0] : null)

  const preparation =
    availabilitySource?.availability.mode === "made_to_order"
      ? preparationText(
          availabilitySource.availability.prep_min_days,
          availabilitySource.availability.prep_max_days,
          labels.businessDays
        )
      : availabilitySource?.availability.mode === "ready_to_ship"
      ? labels.readyToShip
      : null

  const dimensions = spec
    ? `${spec.dimensions_cm.length_cm} × ${spec.dimensions_cm.width_cm} × ${spec.dimensions_cm.height_cm} ${
        locale === "ar" ? "سم" : "cm"
      }`
    : null

  const rows = [
    dimensions
      ? { label: labels.dimensions, value: dimensions, testId: "ica-dimensions" }
      : null,
    spec?.material
      ? {
          label: labels.material,
          value: localizedText(locale, spec.material, spec.material_ar),
          testId: "ica-material",
        }
      : null,
    preparation
      ? {
          label: labels.preparation,
          value: preparation,
          testId: "ica-preparation",
        }
      : null,
  ].filter(Boolean) as { label: string; value: string; testId: string }[]

  if (!rows.length) {
    return null
  }

  return (
    <dl className="flex flex-col gap-y-1 text-small-regular">
      {rows.map((row) => (
        <div key={row.testId} className="flex gap-x-2" data-testid={row.testId}>
          <dt className="font-semibold">{row.label}:</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function ProductActions({ disabled }: ProductActionsProps) {
  const { dictionary } = useLocale()
  const countryCode = useParams().countryCode as string
  const labels = dictionary.product
  const {
    product,
    selectedId,
    selectedCombination,
    quantity,
    isAdding,
    setIsAdding,
    addStatus,
    setAddStatus,
    hasPurchasableCombination,
  } = useIcaSelection()
  const priceLabel = usePriceLabel()
  const availabilityText = useAvailabilityText()
  const actionsRef = useRef<HTMLDivElement>(null)
  const inView = useIntersection(actionsRef, "0px")

  const canAdd = Boolean(
    selectedCombination?.availability.purchasable && selectedId
  )

  const handleAddToCart = async () => {
    if (!canAdd || !selectedId) return

    setIsAdding(true)
    setAddStatus("idle")
    try {
      await addToCart({
        variantId: selectedId,
        quantity,
        countryCode,
      })
      notifyCartUpdated()
      setAddStatus("added")
    } catch {
      setAddStatus("error")
    } finally {
      setIsAdding(false)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    handleAddToCart()
  }

  const buttonLabel = !hasPurchasableCombination
    ? labels.unavailable
    : !selectedCombination
    ? labels.selectCombination
    : !selectedCombination.availability.purchasable
    ? selectedCombination.availability.reason === "paused"
      ? labels.paused
      : selectedCombination.availability.reason === "out_of_stock"
      ? labels.outOfStock
      : labels.unavailable
    : isAdding
    ? labels.adding
    : addStatus === "added"
    ? labels.added
    : labels.addToCart

  return (
    <>
      <div className="flex flex-col gap-y-4" ref={actionsRef}>
        <form
          id={ADD_TO_CART_FORM_ID}
          method="post"
          action={`/${countryCode}/cart/add`}
          onSubmit={handleSubmit}
          className="flex flex-col gap-y-4"
          {...{
            toolname: "add_to_cart",
            tooldescription:
              "Add the selected product variant to the shopping cart",
          }}
        >
          <input type="hidden" name="product_id" value={product.id} />

          <CombinationSwatches
            name="variant_id"
            idPrefix="combination"
            disabled={!!disabled || isAdding}
          />

          <div
            className="text-xl-semi text-ui-fg-base"
            data-testid="product-price"
            data-value={
              selectedCombination
                ? selectedCombination &&
                  product.variants?.find((variant) => variant.id === selectedId)
                    ?.calculated_price?.calculated_amount
                : undefined
            }
          >
            {priceLabel}
          </div>

          <p
            className="text-small-regular text-ui-fg-subtle"
            data-testid="product-availability"
            aria-live="polite"
          >
            {availabilityText}
          </p>

          <QuantitySelector id="product-quantity" />

          <Button
            type="submit"
            disabled={!canAdd || !!disabled || isAdding}
            variant="primary"
            className="w-full min-h-11"
            data-testid="add-product-button"
          >
            {buttonLabel}
          </Button>

          {addStatus === "error" && (
            <p className="text-small-regular text-rose-600" role="alert">
              {labels.addError}
            </p>
          )}

          <PurchaseSummary />
        </form>

        <MobileActions
          show={!inView}
          buttonLabel={buttonLabel}
          canAdd={canAdd && !disabled}
          onAddToCart={handleAddToCart}
          priceLabel={priceLabel}
        />
      </div>
    </>
  )
}
