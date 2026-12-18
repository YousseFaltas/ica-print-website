"use client"

import { clx, Text } from "@modules/common/components/ui"
import {
  colorsForMaterial,
  getColorById,
} from "@modules/custom-printing/content/print-options"
import { usePrintConfiguration } from "@modules/custom-printing/context/print-configuration"

export default function ColorSelector() {
  const { configuration, setColorId } = usePrintConfiguration()
  const colors = colorsForMaterial(configuration.materialId)
  const selected = getColorById(configuration.colorId)

  return (
    <fieldset className="flex flex-col gap-y-4">
      <legend className="mb-1 text-large-semi text-ui-fg-base">Color</legend>
      <div
        className="flex flex-wrap gap-3"
        role="radiogroup"
        aria-label="Print color"
        data-testid="color-selector"
      >
        {colors.map((color) => {
          const id = `print-color-${color.id}`
          const isSelected = color.id === configuration.colorId
          const isLight = isLightHex(color.hex)

          return (
            <div key={color.id}>
              <input
                type="radio"
                id={id}
                name="print-color"
                value={color.id}
                checked={isSelected}
                disabled={!color.available}
                onChange={() => setColorId(color.id)}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                aria-label={color.name}
                title={color.name}
                className={clx(
                  "flex h-10 w-10 cursor-pointer items-center justify-center rounded-rounded border border-ui-border-base peer-focus-visible:ring-2 peer-focus-visible:ring-offset-1 peer-disabled:cursor-not-allowed peer-disabled:opacity-40",
                  {
                    "border-ui-border-interactive ring-1 ring-ui-border-interactive":
                      isSelected,
                    "hover:shadow-elevation-card-rest transition-shadow duration-150 ease-in-out":
                      !isSelected && color.available,
                  }
                )}
                style={{ backgroundColor: color.hex }}
              >
                {isSelected ? (
                  <span
                    className={clx(
                      "h-2.5 w-2.5 rounded-full",
                      isLight ? "bg-ui-fg-base" : "bg-white"
                    )}
                    aria-hidden
                  />
                ) : null}
              </label>
            </div>
          )
        })}
      </div>
      {selected ? (
        <Text className="text-base-regular text-ui-fg-subtle">
          Selected: {selected.name}
          {!selected.available ? " (unavailable)" : ""}
        </Text>
      ) : null}
    </fieldset>
  )
}

function isLightHex(hex: string) {
  const normalized = hex.replace("#", "")
  if (normalized.length !== 6) {
    return false
  }

  const r = parseInt(normalized.slice(0, 2), 16)
  const g = parseInt(normalized.slice(2, 4), 16)
  const b = parseInt(normalized.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.7
}
