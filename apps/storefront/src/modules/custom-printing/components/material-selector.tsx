"use client"

import { clx, Text } from "@modules/common/components/ui"
import {
  getMaterialById,
  PRINT_MATERIALS,
} from "@modules/custom-printing/content/print-options"
import { usePrintConfiguration } from "@modules/custom-printing/context/print-configuration"

export default function MaterialSelector() {
  const { configuration, setMaterialId } = usePrintConfiguration()
  const selected = getMaterialById(configuration.materialId)

  return (
    <fieldset className="flex flex-col gap-y-4">
      <legend className="mb-1 text-large-semi text-ui-fg-base">Material</legend>
      <div className="flex flex-wrap gap-3" data-testid="material-selector">
        {PRINT_MATERIALS.map((material) => {
          const id = `print-material-${material.id}`
          const isSelected = material.id === configuration.materialId

          return (
            <div key={material.id} className="min-w-[calc(50%-0.375rem)] flex-1">
              <input
                type="radio"
                id={id}
                name="print-material"
                value={material.id}
                checked={isSelected}
                disabled={!material.available}
                onChange={() => setMaterialId(material.id)}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                className={clx(
                  "flex h-12 cursor-pointer items-center justify-center rounded-rounded border border-ui-border-base bg-ui-bg-subtle p-3 text-large-regular peer-focus-visible:ring-2 peer-focus-visible:ring-offset-1 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
                  {
                    "border-ui-border-interactive": isSelected,
                    "hover:shadow-elevation-card-rest transition-shadow duration-150 ease-in-out":
                      !isSelected && material.available,
                  }
                )}
              >
                {material.name}
              </label>
            </div>
          )
        })}
      </div>
      {selected ? (
        <Text className="text-base-regular text-ui-fg-subtle">
          {selected.description}
        </Text>
      ) : null}
    </fieldset>
  )
}
