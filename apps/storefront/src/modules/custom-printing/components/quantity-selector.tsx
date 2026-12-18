"use client"

import { Button, clx } from "@modules/common/components/ui"
import { usePrintConfiguration } from "@modules/custom-printing/context/print-configuration"

export default function QuantitySelector({
  disabled,
}: {
  disabled?: boolean
}) {
  const { configuration, setQuantity } = usePrintConfiguration()
  const quantity = configuration.quantity

  return (
    <fieldset className="flex flex-col gap-y-4" disabled={disabled}>
      <legend className="mb-1 text-large-semi text-ui-fg-base">Quantity</legend>
      <div
        className="flex items-center gap-3"
        data-testid="print-quantity-selector"
      >
        <Button
          type="button"
          variant="secondary"
          size="small"
          disabled={disabled || quantity <= 1}
          onClick={() => setQuantity(quantity - 1)}
          aria-label="Decrease quantity"
          className="h-12 w-12 shrink-0"
        >
          −
        </Button>
        <div
          className={clx(
            "flex h-12 min-w-[4.5rem] flex-1 items-center justify-center rounded-rounded border border-ui-border-base bg-ui-bg-subtle text-large-regular",
            disabled && "opacity-50"
          )}
          aria-live="polite"
        >
          {quantity}
        </div>
        <Button
          type="button"
          variant="secondary"
          size="small"
          disabled={disabled}
          onClick={() => setQuantity(quantity + 1)}
          aria-label="Increase quantity"
          className="h-12 w-12 shrink-0"
        >
          +
        </Button>
      </div>
    </fieldset>
  )
}
