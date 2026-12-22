import {
  ArrowDownMini,
  ArrowUpMini,
  Check,
  Plus,
  Trash,
} from "@medusajs/icons"
import {
  Badge,
  Button,
  IconButton,
  Input,
  Label,
  Select,
  Switch,
  Text,
} from "@medusajs/ui"
import { useMemo } from "react"
import {
  AdminColorSwatch,
  deduplicateSwatchesById,
  IcaFulfillmentMode,
  PublicProductPrintSpec,
} from "../lib/ica-catalog-types"
import { IcaSwatchPreview } from "./ica-swatch-preview"

export type RegionRowState = {
  key: string
  region_name: string
  region_name_ar: string
  color_swatch_id: string
}

export type CombinationFormState = {
  variant_id?: string
  combination_name: string
  combination_name_ar: string
  sku: string
  egp_price: string
  fulfillment_mode_override: "inherit" | IcaFulfillmentMode
  is_paused: boolean
  prep_min_days_override: string
  prep_max_days_override: string
  max_mto_quantity: string
  stocked_quantity: string
  image_ids: string[]
  regions: RegionRowState[]
}

export type CombinationFormErrors = Partial<
  Record<
    | "form"
    | "combination_name"
    | "sku"
    | "egp_price"
    | "stocked_quantity"
    | "prep_min_days_override"
    | "prep_max_days_override"
    | "max_mto_quantity"
    | "regions",
    string
  >
>

export function validateCombinationForm(
  form: CombinationFormState,
  productSpec: PublicProductPrintSpec | null
): CombinationFormErrors {
  const errors: CombinationFormErrors = {}

  if (!form.combination_name.trim()) {
    errors.combination_name = "Combination name (EN) is required."
  }
  if (!form.sku.trim()) {
    errors.sku = "Unique SKU is required."
  }

  const price = Number(form.egp_price)
  if (!form.egp_price.trim() || !Number.isFinite(price) || price <= 0) {
    errors.egp_price = "EGP price must be a positive number."
  }

  if (form.stocked_quantity.trim()) {
    const stock = Number(form.stocked_quantity)
    if (!Number.isInteger(stock) || stock < 0) {
      errors.stocked_quantity = "Stocked quantity must be 0 or greater."
    }
  }

  if (form.max_mto_quantity.trim()) {
    const maxQty = Number(form.max_mto_quantity)
    if (!Number.isInteger(maxQty) || maxQty < 1) {
      errors.max_mto_quantity = "Max MTO quantity must be at least 1."
    }
  }

  const effectiveMode: IcaFulfillmentMode =
    form.fulfillment_mode_override === "inherit"
      ? (productSpec?.default_fulfillment_mode ?? "made_to_order")
      : form.fulfillment_mode_override

  const minOverride = form.prep_min_days_override.trim()
    ? Number(form.prep_min_days_override)
    : null
  const maxOverride = form.prep_max_days_override.trim()
    ? Number(form.prep_max_days_override)
    : null

  const effectiveMin = minOverride ?? productSpec?.default_prep_min_days ?? null
  const effectiveMax = maxOverride ?? productSpec?.default_prep_max_days ?? null

  if (minOverride !== null && (!Number.isInteger(minOverride) || minOverride < 1)) {
    errors.prep_min_days_override = "Min days must be a whole number >= 1."
  }
  if (maxOverride !== null && (!Number.isInteger(maxOverride) || maxOverride < 1)) {
    errors.prep_max_days_override = "Max days must be a whole number >= 1."
  }
  if (effectiveMode === "made_to_order") {
    if (effectiveMin === null || effectiveMax === null) {
      errors.prep_min_days_override =
        "Made-to-order combinations require preparation min and max days (either here or in product defaults)."
    } else if (effectiveMin > effectiveMax) {
      errors.prep_max_days_override =
        "Max preparation days cannot be less than min days."
    }
  } else if (
    effectiveMin !== null &&
    effectiveMax !== null &&
    effectiveMin > effectiveMax
  ) {
    errors.prep_max_days_override =
      "Max preparation days cannot be less than min days."
  }

  if (form.regions.length === 0) {
    errors.regions = "At least one region and color assignment is required."
  } else {
    const seenNames = new Set<string>()
    for (const region of form.regions) {
      const normalized = region.region_name.trim().toLowerCase().replace(/\s+/g, " ")
      if (!normalized) {
        errors.regions = "Every region must have an English name."
        break
      }
      if (seenNames.has(normalized)) {
        errors.regions = `Duplicate region name '${region.region_name.trim()}'.`
        break
      }
      seenNames.add(normalized)
      if (!region.color_swatch_id) {
        errors.regions = `Select a color for region '${region.region_name.trim()}'.`
        break
      }
    }
  }

  return errors
}

export function combinationFormToPayload(form: CombinationFormState) {
  return {
    ...(form.variant_id ? { variant_id: form.variant_id } : {}),
    combination_name: form.combination_name.trim(),
    combination_name_ar: form.combination_name_ar.trim() || null,
    sku: form.sku.trim(),
    egp_price: Number(form.egp_price),
    fulfillment_mode_override:
      form.fulfillment_mode_override === "inherit"
        ? null
        : form.fulfillment_mode_override,
    is_paused: form.is_paused,
    prep_min_days_override: form.prep_min_days_override.trim()
      ? Number(form.prep_min_days_override)
      : null,
    prep_max_days_override: form.prep_max_days_override.trim()
      ? Number(form.prep_max_days_override)
      : null,
    max_mto_quantity: form.max_mto_quantity.trim()
      ? Number(form.max_mto_quantity)
      : null,
    stocked_quantity: form.stocked_quantity.trim()
      ? Number(form.stocked_quantity)
      : null,
    image_ids: form.image_ids,
    region_assignments: form.regions.map((r, index) => ({
      region_name: r.region_name.trim(),
      region_name_ar: r.region_name_ar.trim() || null,
      color_swatch_id: r.color_swatch_id,
      rank: index,
    })),
  }
}

type IcaCombinationFormProps = {
  form: CombinationFormState
  errors: CombinationFormErrors
  disabled: boolean
  colors: AdminColorSwatch[]
  savedColorIds: Set<string>
  productSpec: PublicProductPrintSpec | null
  productImages: Array<{ id: string; url: string }>
  onChange: (next: CombinationFormState) => void
  onClearError: (field: keyof CombinationFormErrors) => void
}

export const IcaCombinationForm = ({
  form,
  errors,
  disabled,
  colors,
  savedColorIds,
  productSpec,
  productImages,
  onChange,
  onClearError,
}: IcaCombinationFormProps) => {
  const colorsById = useMemo(
    () => new Map(colors.map((c) => [c.id, c])),
    [colors]
  )

  const selectableColors = useMemo(
    () => colors.filter((c) => !c.is_archived || savedColorIds.has(c.id)),
    [colors, savedColorIds]
  )

  const deduplicatedPreviewColors = useMemo(() => {
    const resolved = form.regions
      .map((r) => colorsById.get(r.color_swatch_id))
      .filter((c): c is AdminColorSwatch => Boolean(c))
    return deduplicateSwatchesById(resolved)
  }, [form.regions, colorsById])

  const effectiveMode: IcaFulfillmentMode =
    form.fulfillment_mode_override === "inherit"
      ? (productSpec?.default_fulfillment_mode ?? "made_to_order")
      : form.fulfillment_mode_override

  const updateRegion = (
    index: number,
    patch: Partial<Omit<RegionRowState, "key">>
  ) => {
    const next = form.regions.map((row, i) =>
      i === index ? { ...row, ...patch } : row
    )
    onChange({ ...form, regions: next })
    onClearError("regions")
  }

  const moveRegion = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= form.regions.length) {
      return
    }
    const next = [...form.regions]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    onChange({ ...form, regions: next })
  }

  const addRegion = () => {
    onChange({
      ...form,
      regions: [
        ...form.regions,
        {
          key: `reg_${Date.now()}_${form.regions.length}`,
          region_name: "",
          region_name_ar: "",
          color_swatch_id: selectableColors[0]?.id ?? "",
        },
      ],
    })
    onClearError("regions")
  }

  const removeRegion = (index: number) => {
    if (form.regions.length <= 1) {
      return
    }
    onChange({
      ...form,
      regions: form.regions.filter((_, i) => i !== index),
    })
    onClearError("regions")
  }

  const toggleImage = (imageId: string) => {
    const exists = form.image_ids.includes(imageId)
    onChange({
      ...form,
      image_ids: exists
        ? form.image_ids.filter((id) => id !== imageId)
        : [...form.image_ids, imageId],
    })
  }

  return (
    <div className="flex flex-col gap-y-5">
      {errors.form && (
        <div className="rounded-md border border-ui-border-error bg-ui-bg-subtle px-4 py-3">
          <Text size="small" leading="compact" className="text-ui-fg-error">
            {errors.form}
          </Text>
        </div>
      )}

      {/* Live deduplicated swatch preview */}
      <div className="flex items-center justify-between gap-x-3 rounded-md border border-ui-border-base bg-ui-bg-subtle px-4 py-3">
        <div className="flex items-center gap-x-3">
          <IcaSwatchPreview
            size="lg"
            paused={form.is_paused}
            colors={deduplicatedPreviewColors}
          />
          <div className="flex flex-col gap-y-0.5">
            <div className="flex items-center gap-x-2">
              <Text size="small" leading="compact" weight="plus">
                {form.combination_name.trim() || "Combination Preview"}
                {form.combination_name_ar.trim()
                  ? ` · ${form.combination_name_ar.trim()}`
                  : ""}
              </Text>
              {deduplicatedPreviewColors.length >= 2 && (
                <Badge size="2xsmall" color="purple">
                  Multicolor ({deduplicatedPreviewColors.length})
                </Badge>
              )}
              {form.is_paused && (
                <Badge size="2xsmall" color="orange">
                  Paused
                </Badge>
              )}
            </div>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Swatch preview deduplicates repeated colors automatically for customer display.
            </Text>
          </div>
        </div>
      </div>

      {/* Identity, SKU & EGP Price */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-combo-name">Combination Name (EN) *</Label>
          <Input
            id="ica-combo-name"
            placeholder="e.g. Midnight Gold"
            disabled={disabled}
            value={form.combination_name}
            onChange={(e) => {
              onChange({ ...form, combination_name: e.target.value })
              onClearError("combination_name")
            }}
          />
          {errors.combination_name && (
            <Text size="small" leading="compact" className="text-ui-fg-error">
              {errors.combination_name}
            </Text>
          )}
        </div>

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-combo-name-ar">Combination Name (AR)</Label>
          <Input
            id="ica-combo-name-ar"
            dir="rtl"
            placeholder="مثال: أسود وذهبي"
            disabled={disabled}
            value={form.combination_name_ar}
            onChange={(e) =>
              onChange({ ...form, combination_name_ar: e.target.value })
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-combo-sku">SKU *</Label>
          <Input
            id="ica-combo-sku"
            placeholder="e.g. ICA-ORG-MG"
            disabled={disabled}
            value={form.sku}
            onChange={(e) => {
              onChange({ ...form, sku: e.target.value })
              onClearError("sku")
            }}
          />
          {errors.sku && (
            <Text size="small" leading="compact" className="text-ui-fg-error">
              {errors.sku}
            </Text>
          )}
        </div>

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-combo-price">Price (EGP) *</Label>
          <Input
            id="ica-combo-price"
            type="number"
            min={1}
            step="any"
            placeholder="450"
            disabled={disabled}
            value={form.egp_price}
            onChange={(e) => {
              onChange({ ...form, egp_price: e.target.value })
              onClearError("egp_price")
            }}
          />
          {errors.egp_price && (
            <Text size="small" leading="compact" className="text-ui-fg-error">
              {errors.egp_price}
            </Text>
          )}
        </div>

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-combo-stock">
            Finished Stock Qty
            {effectiveMode === "ready_to_ship" ? " (Ready to Ship)" : " (optional)"}
          </Label>
          <Input
            id="ica-combo-stock"
            type="number"
            min={0}
            step={1}
            placeholder="0"
            disabled={disabled}
            value={form.stocked_quantity}
            onChange={(e) => {
              onChange({ ...form, stocked_quantity: e.target.value })
              onClearError("stocked_quantity")
            }}
          />
          {errors.stocked_quantity && (
            <Text size="small" leading="compact" className="text-ui-fg-error">
              {errors.stocked_quantity}
            </Text>
          )}
        </div>
      </div>

      {/* Ordered Regions & Color Assignments */}
      <div className="flex flex-col gap-y-3 rounded-md border border-ui-border-base p-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-y-0.5">
            <Text size="small" leading="compact" weight="plus">
              Ordered Region Color Assignments *
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              All combinations of this product must share the same region names (repeated colors across regions are allowed).
            </Text>
          </div>
          <Button
            type="button"
            size="small"
            variant="secondary"
            disabled={disabled}
            onClick={addRegion}
          >
            <Plus />
            Add Region
          </Button>
        </div>

        {errors.regions && (
          <Text size="small" leading="compact" className="text-ui-fg-error">
            {errors.regions}
          </Text>
        )}

        <div className="flex flex-col gap-y-2">
          {form.regions.map((region, idx) => (
            <div
              key={region.key}
              className="grid grid-cols-1 items-end gap-2 rounded-md bg-ui-bg-subtle p-3 sm:grid-cols-12"
            >
              <div className="flex flex-col gap-y-1 sm:col-span-3">
                <Label>Region (EN) *</Label>
                <Input
                  size="small"
                  placeholder="e.g. Body"
                  disabled={disabled}
                  value={region.region_name}
                  onChange={(e) =>
                    updateRegion(idx, { region_name: e.target.value })
                  }
                />
              </div>

              <div className="flex flex-col gap-y-1 sm:col-span-3">
                <Label>Region (AR)</Label>
                <Input
                  size="small"
                  dir="rtl"
                  placeholder="مثال: الجسم"
                  disabled={disabled}
                  value={region.region_name_ar}
                  onChange={(e) =>
                    updateRegion(idx, { region_name_ar: e.target.value })
                  }
                />
              </div>

              <div className="flex flex-col gap-y-1 sm:col-span-4">
                <Label>Color *</Label>
                <Select
                  size="small"
                  disabled={disabled}
                  value={region.color_swatch_id}
                  onValueChange={(value) =>
                    updateRegion(idx, { color_swatch_id: value })
                  }
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Choose color" />
                  </Select.Trigger>
                  <Select.Content>
                    {selectableColors.map((color) => (
                      <Select.Item key={color.id} value={color.id}>
                        <div className="flex items-center gap-x-2">
                          <IcaSwatchPreview size="sm" colors={[color]} />
                          <span>
                            {color.name}
                            {color.is_archived ? " (Archived)" : ""}
                          </span>
                        </div>
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>

              <div className="flex items-center justify-end gap-x-1 sm:col-span-2">
                <IconButton
                  type="button"
                  size="small"
                  variant="transparent"
                  disabled={disabled || idx === 0}
                  onClick={() => moveRegion(idx, -1)}
                  aria-label="Move region up"
                >
                  <ArrowUpMini />
                </IconButton>
                <IconButton
                  type="button"
                  size="small"
                  variant="transparent"
                  disabled={disabled || idx === form.regions.length - 1}
                  onClick={() => moveRegion(idx, 1)}
                  aria-label="Move region down"
                >
                  <ArrowDownMini />
                </IconButton>
                <IconButton
                  type="button"
                  size="small"
                  variant="transparent"
                  disabled={disabled || form.regions.length <= 1}
                  onClick={() => removeRegion(idx)}
                  aria-label="Remove region"
                >
                  <Trash />
                </IconButton>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Fulfillment Overrides & Pause */}
      <div className="flex flex-col gap-y-3 rounded-md border border-ui-border-base p-4">
        <Text size="small" leading="compact" weight="plus">
          Availability & Fulfillment Overrides
        </Text>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-y-1">
            <Label>Fulfillment Mode</Label>
            <Select
              disabled={disabled}
              value={form.fulfillment_mode_override}
              onValueChange={(value) =>
                onChange({
                  ...form,
                  fulfillment_mode_override: value as
                    | "inherit"
                    | IcaFulfillmentMode,
                })
              }
            >
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="inherit">
                  Inherit product default (
                  {productSpec?.default_fulfillment_mode === "ready_to_ship"
                    ? "Ready to Ship"
                    : "Made to Order"}
                  )
                </Select.Item>
                <Select.Item value="ready_to_ship">
                  Override: Ready to Ship
                </Select.Item>
                <Select.Item value="made_to_order">
                  Override: Made to Order
                </Select.Item>
              </Select.Content>
            </Select>
          </div>

          <div className="flex flex-col gap-y-1">
            <Label htmlFor="ica-combo-max-mto">
              Max MTO Qty / Order (optional)
            </Label>
            <Input
              id="ica-combo-max-mto"
              type="number"
              min={1}
              step={1}
              placeholder="No cap"
              disabled={disabled}
              value={form.max_mto_quantity}
              onChange={(e) => {
                onChange({ ...form, max_mto_quantity: e.target.value })
                onClearError("max_mto_quantity")
              }}
            />
            {errors.max_mto_quantity && (
              <Text size="small" leading="compact" className="text-ui-fg-error">
                {errors.max_mto_quantity}
              </Text>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-y-1">
            <Label htmlFor="ica-combo-prep-min">
              Prep Min Days Override (optional)
            </Label>
            <Input
              id="ica-combo-prep-min"
              type="number"
              min={1}
              step={1}
              placeholder={
                productSpec?.default_prep_min_days
                  ? `Default: ${productSpec.default_prep_min_days}`
                  : "e.g. 2"
              }
              disabled={disabled}
              value={form.prep_min_days_override}
              onChange={(e) => {
                onChange({ ...form, prep_min_days_override: e.target.value })
                onClearError("prep_min_days_override")
              }}
            />
            {errors.prep_min_days_override && (
              <Text size="small" leading="compact" className="text-ui-fg-error">
                {errors.prep_min_days_override}
              </Text>
            )}
          </div>

          <div className="flex flex-col gap-y-1">
            <Label htmlFor="ica-combo-prep-max">
              Prep Max Days Override (optional)
            </Label>
            <Input
              id="ica-combo-prep-max"
              type="number"
              min={1}
              step={1}
              placeholder={
                productSpec?.default_prep_max_days
                  ? `Default: ${productSpec.default_prep_max_days}`
                  : "e.g. 4"
              }
              disabled={disabled}
              value={form.prep_max_days_override}
              onChange={(e) => {
                onChange({ ...form, prep_max_days_override: e.target.value })
                onClearError("prep_max_days_override")
              }}
            />
            {errors.prep_max_days_override && (
              <Text size="small" leading="compact" className="text-ui-fg-error">
                {errors.prep_max_days_override}
              </Text>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex flex-col gap-y-0.5">
            <Text size="small" leading="compact" weight="plus">
              Pause Combination
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Paused combinations stay visible as unavailable and are blocked at cart and checkout.
            </Text>
          </div>
          <Switch
            checked={form.is_paused}
            disabled={disabled}
            onCheckedChange={(checked) =>
              onChange({ ...form, is_paused: checked })
            }
          />
        </div>
      </div>

      {/* Variant Photos Picker */}
      <div className="flex flex-col gap-y-2 rounded-md border border-ui-border-base p-4">
        <Text size="small" leading="compact" weight="plus">
          Combination-Specific Photos ({form.image_ids.length} selected)
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Select images uploaded in the product Media section that show this specific color combination. Unassigned product images are treated as shared neutral photos.
        </Text>
        {productImages.length === 0 ? (
          <Text size="small" leading="compact" className="text-ui-fg-muted">
            No product images uploaded yet. Upload photos in the Media section above to assign them here.
          </Text>
        ) : (
          <div className="grid grid-cols-3 gap-2 pt-2 sm:grid-cols-5">
            {productImages.map((img) => {
              const selected = form.image_ids.includes(img.id)
              return (
                <button
                  key={img.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleImage(img.id)}
                  className={`relative aspect-square overflow-hidden rounded-md border-2 transition-all ${
                    selected
                      ? "border-ui-border-interactive ring-2 ring-ui-border-interactive"
                      : "border-ui-border-base opacity-80 hover:opacity-100"
                  }`}
                >
                  <img
                    src={img.url}
                    alt="Product media"
                    className="size-full object-cover"
                  />
                  {selected && (
                    <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-ui-bg-interactive text-ui-fg-on-color">
                      <Check className="size-3" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
