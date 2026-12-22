import { PublicColorRef } from "../lib/ica-catalog-types"

type SwatchColorInput = Pick<
  PublicColorRef,
  "id" | "name" | "hex" | "swatch_image_url" | "fallback_hex"
>

type IcaSwatchPreviewProps = {
  colors: SwatchColorInput[]
  size?: "sm" | "md" | "lg"
  paused?: boolean
}

const SIZE_CLASSES: Record<NonNullable<IcaSwatchPreviewProps["size"]>, string> = {
  sm: "size-5",
  md: "size-7",
  lg: "size-9",
}

function getFillColor(color: SwatchColorInput): string {
  return color.hex || color.fallback_hex || "#9CA3AF"
}

export const IcaSwatchPreview = ({
  colors,
  size = "md",
  paused = false,
}: IcaSwatchPreviewProps) => {
  const sizeClass = SIZE_CLASSES[size]

  if (colors.length === 0) {
    return (
      <span
        className={`${sizeClass} inline-block shrink-0 rounded-full border border-dashed border-ui-border-strong bg-ui-bg-subtle`}
        title="No colors assigned"
      />
    )
  }

  const label = colors.map((c) => c.name).join(" / ")

  if (colors.length === 1) {
    const single = colors[0]
    const style = single.swatch_image_url
      ? {
          backgroundColor: getFillColor(single),
          backgroundImage: `url(${single.swatch_image_url})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }
      : { backgroundColor: getFillColor(single) }

    return (
      <span
        className={`${sizeClass} relative inline-block shrink-0 rounded-full border border-ui-border-strong shadow-sm ${paused ? "opacity-50" : ""}`}
        style={style}
        title={label}
        aria-label={label}
      />
    )
  }

  const step = 360 / colors.length
  const stops = colors.map((color, index) => {
    const start = Math.round(index * step)
    const end = Math.round((index + 1) * step)
    return `${getFillColor(color)} ${start}deg ${end}deg`
  })

  return (
    <span
      className={`${sizeClass} relative inline-block shrink-0 rounded-full border border-ui-border-strong shadow-sm ${paused ? "opacity-50" : ""}`}
      style={{
        backgroundImage: `conic-gradient(${stops.join(", ")})`,
      }}
      title={label}
      aria-label={label}
    />
  )
}
