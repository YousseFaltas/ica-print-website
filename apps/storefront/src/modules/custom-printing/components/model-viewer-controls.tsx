"use client"

import { Button } from "@modules/common/components/ui"

export default function ModelViewerControls({
  onReset,
  onFit,
  onToggleFullscreen,
  isFullscreen,
  disabled,
}: {
  onReset: () => void
  onFit: () => void
  onToggleFullscreen: () => void
  isFullscreen: boolean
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
      <Button
        type="button"
        variant="secondary"
        size="small"
        disabled={disabled}
        onClick={onToggleFullscreen}
      >
        {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
      </Button>
    </div>
  )
}
