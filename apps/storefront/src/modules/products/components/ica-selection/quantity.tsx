"use client"

import { useLocale } from "@lib/i18n/locale-context"
import { useIcaSelection } from "./context"

export default function QuantitySelector({
  id,
  form,
  submit = true,
}: {
  id: string
  form?: string
  submit?: boolean
}) {
  const { dictionary } = useLocale()
  const {
    quantity,
    setQuantity,
    maxQuantity,
    selectedCombination,
  } = useIcaSelection()

  const disabled = !selectedCombination?.availability.purchasable

  return (
    <div className="flex flex-col gap-y-1" data-testid="ica-quantity">
      <label htmlFor={id} className="text-small-semi">
        {dictionary.product.quantity}
      </label>
      <div className="flex items-center gap-x-2">
        <button
          type="button"
          className="min-h-11 min-w-11 rounded-rounded border border-ui-border-base disabled:opacity-40"
          onClick={() => setQuantity(quantity - 1)}
          disabled={disabled || quantity <= 1}
          aria-label={dictionary.product.decreaseQuantity}
          data-testid="quantity-decrease"
        >
          −
        </button>
        <input
          id={id}
          name={submit ? "quantity" : undefined}
          form={form}
          type="number"
          inputMode="numeric"
          min={1}
          max={maxQuantity}
          value={quantity}
          disabled={disabled}
          onChange={(event) => setQuantity(Number(event.target.value))}
          className="h-11 w-16 rounded-rounded border border-ui-border-base text-center text-base"
          aria-label={dictionary.product.quantity}
          data-testid="quantity-input"
        />
        <button
          type="button"
          className="min-h-11 min-w-11 rounded-rounded border border-ui-border-base disabled:opacity-40"
          onClick={() => setQuantity(quantity + 1)}
          disabled={disabled || quantity >= maxQuantity}
          aria-label={dictionary.product.increaseQuantity}
          data-testid="quantity-increase"
        >
          +
        </button>
      </div>
      {selectedCombination?.availability.purchasable && (
        <span className="text-small-regular text-ui-fg-subtle">
          {dictionary.product.maxQuantity}: {maxQuantity}
        </span>
      )}
    </div>
  )
}
