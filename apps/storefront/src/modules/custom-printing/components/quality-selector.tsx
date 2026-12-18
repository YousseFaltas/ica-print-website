"use client"

import { clx, Text } from "@modules/common/components/ui"
import {
  getQualityById,
  PRINT_QUALITIES,
} from "@modules/custom-printing/content/print-options"
import { usePrintConfiguration } from "@modules/custom-printing/context/print-configuration"

export default function QualitySelector() {
  const { configuration, setQualityId } = usePrintConfiguration()
  const selected = getQualityById(configuration.qualityId)

  return (
    <fieldset className="flex flex-col gap-y-4">
      <legend className="mb-1 text-large-semi text-ui-fg-base">Quality</legend>
      <div className="flex flex-col gap-3" data-testid="quality-selector">
        {PRINT_QUALITIES.map((quality) => {
          const id = `print-quality-${quality.id}`
          const isSelected = quality.id === configuration.qualityId

          return (
            <div key={quality.id}>
              <input
                type="radio"
                id={id}
                name="print-quality"
                value={quality.id}
                checked={isSelected}
                onChange={() => setQualityId(quality.id)}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                className={clx(
                  "flex h-12 cursor-pointer items-center justify-between gap-3 rounded-rounded border border-ui-border-base bg-ui-bg-subtle px-4 text-large-regular peer-focus-visible:ring-2 peer-focus-visible:ring-offset-1",
                  {
                    "border-ui-border-interactive": isSelected,
                    "hover:shadow-elevation-card-rest transition-shadow duration-150 ease-in-out":
                      !isSelected,
                  }
                )}
              >
                <span>{quality.name}</span>
                <span className="text-base-regular text-ui-fg-subtle">
                  {quality.layerHeightMm.toFixed(2)} mm
                </span>
              </label>
            </div>
          )
        })}
      </div>
      <Text className="text-base-regular text-ui-fg-subtle">
        Lower layer height means finer detail and a longer print.{" "}
        {selected ? selected.description : null}
      </Text>
    </fieldset>
  )
}
