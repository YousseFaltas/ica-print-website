"use client"

import { Heading } from "@modules/common/components/ui"

import ColorSelector from "./color-selector"
import InfillSelector from "./infill-selector"
import MaterialSelector from "./material-selector"
import QualitySelector from "./quality-selector"

export default function PrintConfigurationPanel() {
  return (
    <div
      className="flex flex-col gap-y-10"
      data-testid="print-configuration-panel"
    >
      <Heading level="h2" className="text-ui-fg-base text-xl-regular">
        Print settings
      </Heading>
      <MaterialSelector />
      <ColorSelector />
      <QualitySelector />
      <InfillSelector />
    </div>
  )
}
