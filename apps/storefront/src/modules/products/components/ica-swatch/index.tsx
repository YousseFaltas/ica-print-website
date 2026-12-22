"use client"

import type { IcaColor, IcaVariant } from "@lib/data/ica-catalog"
import { localizedText } from "@lib/i18n/dictionaries"
import { useLocale } from "@lib/i18n/locale-context"
import { clx } from "@modules/common/components/ui"
import { useIcaSelection } from "../ica-selection/context"

type SwatchColor = Pick<
  IcaColor,
  "id" | "name" | "name_ar" | "hex" | "swatch_image_url" | "fallback_hex"
>

function fillColor(color: SwatchColor) {
  return color.hex || color.fallback_hex || "#9CA3AF"
}

export function IcaSwatch({
  colors,
  size = "md",
  unavailable = false,
}: {
  colors: SwatchColor[]
  size?: "sm" | "md" | "lg"
  unavailable?: boolean
}) {
  const { locale } = useLocale()
  const unique = colors.filter(
    (color, index) => colors.findIndex((item) => item.id === color.id) === index
  )
  const sizeClass =
    size === "sm" ? "size-5" : size === "lg" ? "size-10" : "size-8"
  const label = unique
    .map((color) => localizedText(locale, color.name, color.name_ar))
    .join(" / ")

  if (unique.length === 0) {
    return (
      <span
        className={clx(
          sizeClass,
          "inline-block shrink-0 rounded-full border border-dashed border-ui-border-strong bg-ui-bg-subtle"
        )}
        aria-hidden="true"
      />
    )
  }

  let style: React.CSSProperties
  if (unique.length === 1) {
    const single = unique[0]
    style = single.swatch_image_url
      ? {
          backgroundColor: fillColor(single),
          backgroundImage: `url("${single.swatch_image_url}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }
      : { backgroundColor: fillColor(single) }
  } else {
    const step = 360 / unique.length
    const stops = unique.map((color, index) => {
      const start = Math.round(index * step)
      const end = Math.round((index + 1) * step)
      return `${fillColor(color)} ${start}deg ${end}deg`
    })
    style = { backgroundImage: `conic-gradient(${stops.join(", ")})` }
  }

  return (
    <span
      className={clx(
        sizeClass,
        "relative inline-block shrink-0 rounded-full border border-ui-border-strong shadow-sm",
        unavailable && "opacity-40"
      )}
      style={style}
      title={label}
      aria-hidden="true"
    />
  )
}

function availabilityLabel(
  combination: IcaVariant,
  labels: { paused: string; outOfStock: string; unavailable: string }
) {
  if (combination.availability.purchasable) {
    return null
  }
  if (combination.availability.reason === "paused") {
    return labels.paused
  }
  if (combination.availability.reason === "out_of_stock") {
    return labels.outOfStock
  }
  return labels.unavailable
}

export function CombinationSwatches({
  name,
  idPrefix,
  form,
  disabled = false,
}: {
  name: string
  idPrefix: string
  form?: string
  disabled?: boolean
}) {
  const { locale, dictionary } = useLocale()
  const {
    combinations,
    selectedId,
    selectedCombination,
    selectCombination,
  } = useIcaSelection()
  const labels = dictionary.product

  if (combinations.length === 0) {
    return null
  }

  if (combinations.length === 1) {
    const combination = combinations[0]
    const combinationName = localizedText(
      locale,
      combination.combination_name,
      combination.combination_name_ar
    )
    const status = availabilityLabel(combination, labels)

    return (
      <div className="flex flex-col gap-y-3" data-testid="ica-combination">
        <input
          type="hidden"
          name={name}
          value={combination.availability.purchasable ? combination.variant_id : ""}
          form={form}
        />
        <span className="text-small-semi">{labels.colors}</span>
        <div
          className={clx(
            "flex items-center gap-x-3",
            !combination.availability.purchasable && "opacity-60"
          )}
        >
          <IcaSwatch
            colors={combination.swatch_colors}
            size="lg"
            unavailable={!combination.availability.purchasable}
          />
          <div className="flex flex-col">
            <span className="text-small-regular">{combinationName}</span>
            <span className="text-small-regular text-ui-fg-subtle">
              {combination.swatch_colors
                .map((color) => localizedText(locale, color.name, color.name_ar))
                .join(" / ")}
            </span>
            {status && (
              <span className="text-small-regular text-ui-fg-subtle">
                {status}
              </span>
            )}
          </div>
        </div>
        <RegionBreakdown combination={combination} />
      </div>
    )
  }

  return (
    <fieldset
      className="flex flex-col gap-y-3"
      data-testid="ica-combination-selector"
    >
      <legend className="text-small-semi mb-2">{labels.colorCombination}</legend>
      {!selectedCombination && (
        <p className="text-small-regular text-ui-fg-subtle">
          {labels.chooseCombination}
        </p>
      )}
      <div className="flex flex-col gap-y-2">
        {combinations.map((combination) => {
          const unavailable = !combination.availability.purchasable
          const checked = selectedId === combination.variant_id
          const combinationName = localizedText(
            locale,
            combination.combination_name,
            combination.combination_name_ar
          )
          const status = availabilityLabel(combination, labels)
          const inputId = `${idPrefix}-${combination.variant_id}`

          return (
            <label
              key={combination.variant_id}
              htmlFor={inputId}
              className={clx(
                "flex min-h-11 items-center gap-x-3 rounded-rounded border px-3 py-2",
                checked
                  ? "border-ui-fg-base"
                  : "border-ui-border-base",
                unavailable
                  ? "cursor-not-allowed opacity-60"
                  : "cursor-pointer hover:border-ui-fg-muted",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ui-fg-interactive"
              )}
              data-testid="ica-combination-option"
              data-variant-id={combination.variant_id}
              data-unavailable={unavailable ? "true" : "false"}
            >
              <input
                id={inputId}
                type="radio"
                name={name}
                form={form}
                value={combination.variant_id}
                checked={checked}
                disabled={disabled || unavailable}
                required={!selectedId}
                onChange={() => selectCombination(combination.variant_id)}
                className="size-4 shrink-0 accent-current"
                aria-label={
                  status ? `${combinationName}, ${status}` : combinationName
                }
              />
              <IcaSwatch
                colors={combination.swatch_colors}
                size="lg"
                unavailable={unavailable}
              />
              <span className="flex flex-col">
                <span
                  className={clx(
                    "text-small-regular",
                    unavailable && "line-through"
                  )}
                >
                  {combinationName}
                </span>
                {status && (
                  <span className="text-small-regular text-ui-fg-subtle">
                    {status}
                  </span>
                )}
              </span>
            </label>
          )
        })}
      </div>
      {selectedCombination && (
        <RegionBreakdown combination={selectedCombination} />
      )}
    </fieldset>
  )
}

export function RegionBreakdown({
  combination,
}: {
  combination: IcaVariant
}) {
  const { locale, dictionary } = useLocale()

  if (!combination.regions.length) {
    return null
  }

  return (
    <div className="flex flex-col gap-y-2" data-testid="ica-regions">
      <span className="text-small-semi">{dictionary.product.regions}</span>
      <ul className="flex flex-col gap-y-1">
        {[...combination.regions]
          .sort((a, b) => a.rank - b.rank)
          .map((region) => (
            <li
              key={region.id}
              className="flex min-h-8 items-center gap-x-2 text-small-regular"
            >
              <IcaSwatch colors={[region.color]} size="sm" />
              <span>
                {localizedText(locale, region.region_name, region.region_name_ar)}
              </span>
              <span className="text-ui-fg-subtle">
                {localizedText(
                  locale,
                  region.color.name,
                  region.color.name_ar
                )}
              </span>
            </li>
          ))}
      </ul>
    </div>
  )
}
