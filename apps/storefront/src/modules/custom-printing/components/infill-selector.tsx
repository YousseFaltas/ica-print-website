"use client"

import { Text } from "@modules/common/components/ui"
import { INFILL_CONFIG } from "@modules/custom-printing/content/print-options"
import { usePrintConfiguration } from "@modules/custom-printing/context/print-configuration"
import * as Slider from "@radix-ui/react-slider"

export default function InfillSelector() {
  const { configuration, setInfillPercent } = usePrintConfiguration()
  const { min, max, step } = INFILL_CONFIG

  return (
    <fieldset className="flex flex-col gap-y-4">
      <legend className="mb-1 text-large-semi text-ui-fg-base">
        Infill density
      </legend>
      <div className="flex items-baseline justify-between gap-3">
        <Text className="text-base-regular text-ui-fg-subtle">
          How solid the inside of the print is
        </Text>
        <Text className="text-large-semi text-ui-fg-base">
          {configuration.infillPercent}%
        </Text>
      </div>
      <Slider.Root
        className="relative flex h-6 w-full touch-none select-none items-center"
        value={[configuration.infillPercent]}
        min={min}
        max={max}
        step={step}
        onValueChange={(next) => setInfillPercent(next[0] ?? min)}
        aria-label="Infill density"
        data-testid="infill-selector"
      >
        <Slider.Track className="relative h-1 w-full grow rounded-full bg-ui-border-base">
          <Slider.Range className="absolute h-full rounded-full bg-ui-fg-interactive" />
        </Slider.Track>
        <Slider.Thumb
          className="block h-5 w-5 rounded-full border border-ui-border-interactive bg-ui-bg-base shadow-elevation-card-rest outline-none focus-visible:ring-2 focus-visible:ring-ui-fg-interactive"
          aria-label="Infill percent"
        />
      </Slider.Root>
      <div className="flex items-center justify-between">
        <span className="text-base-regular text-ui-fg-subtle">{min}%</span>
        <span className="text-base-regular text-ui-fg-subtle">{max}%</span>
      </div>
    </fieldset>
  )
}
