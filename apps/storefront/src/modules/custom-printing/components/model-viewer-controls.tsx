"use client"

import { Button } from "@modules/common/components/ui"

export default function ModelViewerControls({
  onReset,
  onFit,
  disabled,
}: {
  onReset: () => void
  onFit: () => void
  disabled?: boolean
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button
        type="button"
        variant="secondary"
        size="small"
        disabled={disabled}
        onClick={onReset}
      >
        Reset view
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="small"
        disabled={disabled}
        onClick={onFit}
      >
        Fit model
      </Button>
    </div>
  )
}
