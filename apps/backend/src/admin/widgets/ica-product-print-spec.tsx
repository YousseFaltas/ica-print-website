import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import {
  Check,
  DocumentText,
  ExclamationCircle,
  InformationCircle,
  PencilSquare,
  Photo,
  Spinner,
} from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  Select,
  Switch,
  Text,
  Textarea,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { sdk } from "../lib/client"
import {
  AdminProductPrintSpecResponse,
  getErrorMessage,
  ICA_DESCRIPTION_TEMPLATE,
  ICA_PHOTO_GUIDANCE,
  IcaFulfillmentMode,
  mmToCmDisplay,
  PublicProductPrintSpec,
} from "../lib/ica-catalog-types"

type SpecFormState = {
  material: string
  material_ar: string
  length_mm: string
  width_mm: string
  height_mm: string
  weight_g: string
  finish: string
  finish_ar: string
  care: string
  care_ar: string
  contents: string
  contents_ar: string
  assembly: string
  assembly_ar: string
  piece_count: string
  intended_use: string
  intended_use_ar: string
  default_fulfillment_mode: IcaFulfillmentMode
  is_active: boolean
  default_prep_min_days: string
  default_prep_max_days: string
}

type SpecFormErrors = Partial<Record<keyof SpecFormState | "form", string>>

const EMPTY_SPEC_FORM: SpecFormState = {
  material: "PLA",
  material_ar: "",
  length_mm: "",
  width_mm: "",
  height_mm: "",
  weight_g: "",
  finish: "",
  finish_ar: "",
  care: "",
  care_ar: "",
  contents: "",
  contents_ar: "",
  assembly: "",
  assembly_ar: "",
  piece_count: "",
  intended_use: "",
  intended_use_ar: "",
  default_fulfillment_mode: "made_to_order",
  is_active: true,
  default_prep_min_days: "2",
  default_prep_max_days: "4",
}

function specToFormState(spec: PublicProductPrintSpec | null): SpecFormState {
  if (!spec) {
    return { ...EMPTY_SPEC_FORM }
  }
  return {
    material: spec.material,
    material_ar: spec.material_ar ?? "",
    length_mm: String(spec.length_mm),
    width_mm: String(spec.width_mm),
    height_mm: String(spec.height_mm),
    weight_g: String(spec.weight_g),
    finish: spec.finish ?? "",
    finish_ar: spec.finish_ar ?? "",
    care: spec.care ?? "",
    care_ar: spec.care_ar ?? "",
    contents: spec.contents ?? "",
    contents_ar: spec.contents_ar ?? "",
    assembly: spec.assembly ?? "",
    assembly_ar: spec.assembly_ar ?? "",
    piece_count: spec.piece_count !== null ? String(spec.piece_count) : "",
    intended_use: spec.intended_use ?? "",
    intended_use_ar: spec.intended_use_ar ?? "",
    default_fulfillment_mode: spec.default_fulfillment_mode,
    is_active: spec.is_active,
    default_prep_min_days:
      spec.default_prep_min_days !== null
        ? String(spec.default_prep_min_days)
        : "",
    default_prep_max_days:
      spec.default_prep_max_days !== null
        ? String(spec.default_prep_max_days)
        : "",
  }
}

function validateSpecForm(form: SpecFormState): SpecFormErrors {
  const errors: SpecFormErrors = {}
  if (!form.material.trim()) {
    errors.material = "Material is required."
  }

  const positiveFields: Array<
    [keyof SpecFormState, string]
  > = [
    ["length_mm", "Length (mm)"],
    ["width_mm", "Width (mm)"],
    ["height_mm", "Height (mm)"],
    ["weight_g", "Weight (g)"],
  ]

  for (const [key, label] of positiveFields) {
    const num = Number(form[key])
    if (!String(form[key]).trim() || !Number.isFinite(num) || num <= 0) {
      errors[key] = `${label} must be a positive number.`
    }
  }

  if (form.piece_count.trim()) {
    const pieces = Number(form.piece_count)
    if (!Number.isInteger(pieces) || pieces <= 0) {
      errors.piece_count = "Piece count must be a positive whole number."
    }
  }

  const hasMin = form.default_prep_min_days.trim().length > 0
  const hasMax = form.default_prep_max_days.trim().length > 0
  const minDays = hasMin ? Number(form.default_prep_min_days) : null
  const maxDays = hasMax ? Number(form.default_prep_max_days) : null

  if (form.default_fulfillment_mode === "made_to_order") {
    if (minDays === null || !Number.isInteger(minDays) || minDays < 1) {
      errors.default_prep_min_days =
        "Min preparation days must be at least 1 for made-to-order products."
    }
    if (maxDays === null || !Number.isInteger(maxDays) || maxDays < 1) {
      errors.default_prep_max_days =
        "Max preparation days must be at least 1 for made-to-order products."
    }
    if (
      minDays !== null &&
      maxDays !== null &&
      Number.isInteger(minDays) &&
      Number.isInteger(maxDays) &&
      minDays > maxDays
    ) {
      errors.default_prep_max_days =
        "Max preparation days must be greater than or equal to min days."
    }
  } else if (hasMin || hasMax) {
    if (minDays !== null && (!Number.isInteger(minDays) || minDays < 1)) {
      errors.default_prep_min_days = "Must be a positive whole number."
    }
    if (maxDays !== null && (!Number.isInteger(maxDays) || maxDays < 1)) {
      errors.default_prep_max_days = "Must be a positive whole number."
    }
    if (minDays !== null && maxDays !== null && minDays > maxDays) {
      errors.default_prep_max_days = "Max days cannot be less than min days."
    }
  }

  return errors
}

function specFormToPayload(form: SpecFormState) {
  return {
    material: form.material.trim(),
    material_ar: form.material_ar.trim() || null,
    length_mm: Number(form.length_mm),
    width_mm: Number(form.width_mm),
    height_mm: Number(form.height_mm),
    weight_g: Number(form.weight_g),
    finish: form.finish.trim() || null,
    finish_ar: form.finish_ar.trim() || null,
    care: form.care.trim() || null,
    care_ar: form.care_ar.trim() || null,
    contents: form.contents.trim() || null,
    contents_ar: form.contents_ar.trim() || null,
    assembly: form.assembly.trim() || null,
    assembly_ar: form.assembly_ar.trim() || null,
    piece_count: form.piece_count.trim() ? Number(form.piece_count) : null,
    intended_use: form.intended_use.trim() || null,
    intended_use_ar: form.intended_use_ar.trim() || null,
    default_fulfillment_mode: form.default_fulfillment_mode,
    is_active: form.is_active,
    default_prep_min_days: form.default_prep_min_days.trim()
      ? Number(form.default_prep_min_days)
      : null,
    default_prep_max_days: form.default_prep_max_days.trim()
      ? Number(form.default_prep_max_days)
      : null,
  }
}

const IcaProductPrintSpecWidget = ({
  data: product,
}: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()

  const [editOpen, setEditOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [form, setForm] = useState<SpecFormState>(EMPTY_SPEC_FORM)
  const [errors, setErrors] = useState<SpecFormErrors>({})

  const { data, isLoading } = useQuery<AdminProductPrintSpecResponse>({
    queryKey: ["ica-product-print-spec", product.id],
    queryFn: () =>
      sdk.client.fetch<AdminProductPrintSpecResponse>(
        `/admin/ica-catalog/products/${product.id}/print-spec`
      ),
  })

  const saveSpecMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof specFormToPayload>) =>
      sdk.client.fetch(
        `/admin/ica-catalog/products/${product.id}/print-spec`,
        {
          method: "POST",
          body: payload,
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["ica-product-print-spec", product.id],
      })
      queryClient.invalidateQueries({ queryKey: ["product", product.id] })
      toast.success("Physical specifications saved")
      setEditOpen(false)
      setErrors({})
    },
    onError: (error) => {
      const message = getErrorMessage(
        error,
        "Failed to save physical specifications"
      )
      setErrors({ form: message })
      toast.error(message)
    },
  })

  const applyTemplateMutation = useMutation({
    mutationFn: (description: string) =>
      sdk.admin.product.update(product.id, { description }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["product", product.id] })
      queryClient.invalidateQueries({
        queryKey: ["ica-product-print-spec", product.id],
      })
      toast.success("Description template inserted into product")
      setGuideOpen(false)
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(error, "Failed to update product description")
      )
    },
  })

  const spec = data?.print_spec ?? null

  const publishIssues = useMemo(() => {
    if (!data) {
      return []
    }
    const issues: string[] = []
    if (!data.print_spec) {
      issues.push("Add physical specifications (dimensions, weight, material).")
    }
    const optionTitles = data.product_options.map((o) =>
      o.title.trim().toLowerCase()
    )
    if (optionTitles.length !== 1 || optionTitles[0] !== "color") {
      issues.push(
        "Product must use a single 'Color' option (no Size or extra options). Saving a combination below sets this up automatically."
      )
    }
    if (data.variants.length === 0) {
      issues.push("Add at least one color combination.")
    } else {
      const unconfigured = data.variants.filter((v) => !v.print_config)
      if (unconfigured.length > 0) {
        issues.push(
          `${unconfigured.length} variant(s) still need region color assignments.`
        )
      }
      const missingPriceOrSku = data.variants.filter(
        (v) => !v.sku || v.egp_price === null || v.egp_price <= 0
      )
      if (missingPriceOrSku.length > 0) {
        issues.push(
          `${missingPriceOrSku.length} variant(s) are missing a SKU or EGP price.`
        )
      }
    }
    return issues
  }, [data])

  const liveCmPreview = useMemo(() => {
    const l = Number(form.length_mm)
    const w = Number(form.width_mm)
    const h = Number(form.height_mm)
    if (l > 0 && w > 0 && h > 0) {
      return mmToCmDisplay(l, w, h)
    }
    return null
  }, [form.length_mm, form.width_mm, form.height_mm])

  const handleOpenEdit = () => {
    setForm(specToFormState(spec))
    setErrors({})
    setEditOpen(true)
  }

  const handleSubmit = () => {
    const validationErrors = validateSpecForm(form)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors({})
    saveSpecMutation.mutate(specFormToPayload(form))
  }

  const handleCopyTemplate = async () => {
    const dimsText = spec
      ? `${spec.dimensions_cm.formatted} | Weight: ${spec.weight_g} g`
      : "L × W × H cm | Weight: ___ g"
    const filled = ICA_DESCRIPTION_TEMPLATE.replace(
      "L × W × H cm | Weight: ___ g",
      dimsText
    ).replace("PLA", spec?.material || "PLA")

    try {
      await navigator.clipboard.writeText(filled)
      setCopied(true)
      toast.success("Template copied to clipboard")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Could not copy automatically — select text below to copy.")
    }
  }

  const handleInsertTemplate = async () => {
    const dimsText = spec
      ? `${spec.dimensions_cm.formatted} | Weight: ${spec.weight_g} g`
      : "L × W × H cm | Weight: ___ g"
    const filled = ICA_DESCRIPTION_TEMPLATE.replace(
      "L × W × H cm | Weight: ___ g",
      dimsText
    ).replace("PLA", spec?.material || "PLA")

    if (product.description && product.description.trim().length > 0) {
      const confirmed = await prompt({
        title: "Replace existing product description?",
        description:
          "This product already has a description. Inserting the ICA template will overwrite the current description text.",
        confirmText: "Replace",
        cancelText: "Cancel",
      })
      if (!confirmed) {
        return
      }
    }

    applyTemplateMutation.mutate(filled)
  }

  const optionalRows = useMemo(() => {
    if (!spec) {
      return []
    }
    const entries: Array<{ label: string; value: string }> = []
    const joinBilingual = (en: string | null, ar: string | null) =>
      [en, ar].filter(Boolean).join(" · ")

    if (spec.finish || spec.finish_ar) {
      entries.push({
        label: "Finish",
        value: joinBilingual(spec.finish, spec.finish_ar),
      })
    }
    if (spec.piece_count !== null) {
      entries.push({ label: "Piece Count", value: String(spec.piece_count) })
    }
    if (spec.contents || spec.contents_ar) {
      entries.push({
        label: "Contents",
        value: joinBilingual(spec.contents, spec.contents_ar),
      })
    }
    if (spec.assembly || spec.assembly_ar) {
      entries.push({
        label: "Assembly",
        value: joinBilingual(spec.assembly, spec.assembly_ar),
      })
    }
    if (spec.intended_use || spec.intended_use_ar) {
      entries.push({
        label: "Intended Use",
        value: joinBilingual(spec.intended_use, spec.intended_use_ar),
      })
    }
    if (spec.care || spec.care_ar) {
      entries.push({
        label: "Care",
        value: joinBilingual(spec.care, spec.care_ar),
      })
    }
    return entries
  }, [spec])

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <div className="flex items-center gap-x-2">
            <Heading level="h2">Physical Specifications & Fulfillment</Heading>
            {spec && (
              <Badge size="2xsmall" color={spec.is_active ? "green" : "orange"}>
                {spec.is_active ? "Active" : "Inactive"}
              </Badge>
            )}
          </div>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Printed dimensions (stored in mm, displayed in cm), weight, material, and product-level fulfillment defaults.
          </Text>
        </div>

        <div className="flex items-center gap-x-2">
          <Button
            size="small"
            variant="secondary"
            onClick={() => setGuideOpen(true)}
          >
            <DocumentText />
            Description & Photo Guide
          </Button>
          <Button size="small" variant="secondary" onClick={handleOpenEdit}>
            <PencilSquare />
            {spec ? "Edit Specs" : "Configure Specs"}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center px-6 py-8">
          <Spinner className="animate-spin text-ui-fg-subtle" />
        </div>
      ) : (
        <div className="flex flex-col gap-y-4 px-6 py-4">
          {publishIssues.length > 0 && (
            <div className="flex flex-col gap-y-1.5 rounded-md border border-ui-border-base bg-ui-bg-subtle px-4 py-3">
              <div className="flex items-center gap-x-2">
                <ExclamationCircle className="text-ui-fg-interactive" />
                <Text size="small" leading="compact" weight="plus">
                  Required before publishing
                </Text>
              </div>
              <ul className="list-disc pl-5">
                {publishIssues.map((issue) => (
                  <li key={issue}>
                    <Text
                      size="small"
                      leading="compact"
                      className="text-ui-fg-subtle"
                    >
                      {issue}
                    </Text>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!spec ? (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              No physical print specifications saved yet. Drafts can remain incomplete, but dimensions, weight, material, and fulfillment defaults are required before publishing.
            </Text>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-y-1">
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    Dimensions (L × W × H)
                  </Text>
                  <Text size="small" leading="compact" weight="plus">
                    {spec.dimensions_cm.formatted}
                  </Text>
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-muted"
                  >
                    {spec.length_mm} × {spec.width_mm} ×{" "}
                    {spec.height_mm} mm
                  </Text>
                </div>

                <div className="flex flex-col gap-y-1">
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    Weight
                  </Text>
                  <Text size="small" leading="compact" weight="plus">
                    {spec.weight_g} g
                  </Text>
                </div>

                <div className="flex flex-col gap-y-1">
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    Material
                  </Text>
                  <Text size="small" leading="compact" weight="plus">
                    {spec.material}
                    {spec.material_ar ? ` · ${spec.material_ar}` : ""}
                  </Text>
                </div>

                <div className="flex flex-col gap-y-1">
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    Default Fulfillment
                  </Text>
                  <div className="flex items-center gap-x-2">
                    <Badge
                      size="2xsmall"
                      color={
                        spec.default_fulfillment_mode === "ready_to_ship"
                          ? "green"
                          : "blue"
                      }
                    >
                      {spec.default_fulfillment_mode === "ready_to_ship"
                        ? "Ready to Ship"
                        : "Made to Order"}
                    </Badge>
                    {spec.default_prep_min_days !== null &&
                      spec.default_prep_max_days !== null && (
                        <Text
                          size="small"
                          leading="compact"
                          className="text-ui-fg-subtle"
                        >
                          {spec.default_prep_min_days}–
                          {spec.default_prep_max_days} days
                        </Text>
                      )}
                  </div>
                </div>
              </div>

              {optionalRows.length > 0 && (
                <div className="grid grid-cols-1 gap-3 border-t border-ui-border-base pt-4 sm:grid-cols-2">
                  {optionalRows.map((row) => (
                    <div key={row.label} className="flex flex-col gap-y-0.5">
                      <Text
                        size="small"
                        leading="compact"
                        className="text-ui-fg-subtle"
                      >
                        {row.label}
                      </Text>
                      <Text size="small" leading="compact" weight="plus">
                        {row.value}
                      </Text>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <Drawer open={editOpen} onOpenChange={setEditOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Physical Specifications & Defaults</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex-1 overflow-auto p-6">
            <div className="flex flex-col gap-y-5">
              {errors.form && (
                <div className="rounded-md border border-ui-border-error bg-ui-bg-subtle px-4 py-3">
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-error"
                  >
                    {errors.form}
                  </Text>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="ica-spec-material">Material (EN) *</Label>
                  <Input
                    id="ica-spec-material"
                    placeholder="e.g. PLA, PETG"
                    disabled={saveSpecMutation.isPending}
                    value={form.material}
                    onChange={(e) => {
                      setForm({ ...form, material: e.target.value })
                      setErrors((prev) => ({ ...prev, material: undefined }))
                    }}
                  />
                  {errors.material && (
                    <Text
                      size="small"
                      leading="compact"
                      className="text-ui-fg-error"
                    >
                      {errors.material}
                    </Text>
                  )}
                </div>

                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="ica-spec-material-ar">Material (AR)</Label>
                  <Input
                    id="ica-spec-material-ar"
                    dir="rtl"
                    placeholder="مثال: PLA"
                    disabled={saveSpecMutation.isPending}
                    value={form.material_ar}
                    onChange={(e) =>
                      setForm({ ...form, material_ar: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="flex flex-col gap-y-2">
                <div className="flex items-center justify-between">
                  <Text size="small" leading="compact" weight="plus">
                    Printed Dimensions (mm) *
                  </Text>
                  {liveCmPreview && (
                    <Text
                      size="small"
                      leading="compact"
                      className="text-ui-fg-subtle"
                    >
                      Storefront display: {liveCmPreview}
                    </Text>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-length">Length (mm)</Label>
                    <Input
                      id="ica-spec-length"
                      type="number"
                      min={1}
                      step="any"
                      disabled={saveSpecMutation.isPending}
                      value={form.length_mm}
                      onChange={(e) => {
                        setForm({ ...form, length_mm: e.target.value })
                        setErrors((prev) => ({ ...prev, length_mm: undefined }))
                      }}
                    />
                    {errors.length_mm && (
                      <Text
                        size="small"
                        leading="compact"
                        className="text-ui-fg-error"
                      >
                        {errors.length_mm}
                      </Text>
                    )}
                  </div>

                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-width">Width (mm)</Label>
                    <Input
                      id="ica-spec-width"
                      type="number"
                      min={1}
                      step="any"
                      disabled={saveSpecMutation.isPending}
                      value={form.width_mm}
                      onChange={(e) => {
                        setForm({ ...form, width_mm: e.target.value })
                        setErrors((prev) => ({ ...prev, width_mm: undefined }))
                      }}
                    />
                    {errors.width_mm && (
                      <Text
                        size="small"
                        leading="compact"
                        className="text-ui-fg-error"
                      >
                        {errors.width_mm}
                      </Text>
                    )}
                  </div>

                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-height">Height (mm)</Label>
                    <Input
                      id="ica-spec-height"
                      type="number"
                      min={1}
                      step="any"
                      disabled={saveSpecMutation.isPending}
                      value={form.height_mm}
                      onChange={(e) => {
                        setForm({ ...form, height_mm: e.target.value })
                        setErrors((prev) => ({ ...prev, height_mm: undefined }))
                      }}
                    />
                    {errors.height_mm && (
                      <Text
                        size="small"
                        leading="compact"
                        className="text-ui-fg-error"
                      >
                        {errors.height_mm}
                      </Text>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="ica-spec-weight">Weight (grams) *</Label>
                  <Input
                    id="ica-spec-weight"
                    type="number"
                    min={1}
                    step="any"
                    disabled={saveSpecMutation.isPending}
                    value={form.weight_g}
                    onChange={(e) => {
                      setForm({ ...form, weight_g: e.target.value })
                      setErrors((prev) => ({ ...prev, weight_g: undefined }))
                    }}
                  />
                  {errors.weight_g && (
                    <Text
                      size="small"
                      leading="compact"
                      className="text-ui-fg-error"
                    >
                      {errors.weight_g}
                    </Text>
                  )}
                </div>

                <div className="flex flex-col gap-y-2">
                  <Label htmlFor="ica-spec-pieces">Piece Count (optional)</Label>
                  <Input
                    id="ica-spec-pieces"
                    type="number"
                    min={1}
                    step={1}
                    disabled={saveSpecMutation.isPending}
                    value={form.piece_count}
                    onChange={(e) => {
                      setForm({ ...form, piece_count: e.target.value })
                      setErrors((prev) => ({ ...prev, piece_count: undefined }))
                    }}
                  />
                  {errors.piece_count && (
                    <Text
                      size="small"
                      leading="compact"
                      className="text-ui-fg-error"
                    >
                      {errors.piece_count}
                    </Text>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-y-3 rounded-md border border-ui-border-base p-4">
                <Text size="small" leading="compact" weight="plus">
                  Default Fulfillment Settings
                </Text>

                <div className="flex flex-col gap-y-2">
                  <Label>Default Mode *</Label>
                  <Select
                    disabled={saveSpecMutation.isPending}
                    value={form.default_fulfillment_mode}
                    onValueChange={(value) => {
                      setForm({
                        ...form,
                        default_fulfillment_mode: value as IcaFulfillmentMode,
                      })
                      setErrors((prev) => ({
                        ...prev,
                        default_prep_min_days: undefined,
                        default_prep_max_days: undefined,
                      }))
                    }}
                  >
                    <Select.Trigger>
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="ready_to_ship">
                        Ready to Ship (capped by finished stock)
                      </Select.Item>
                      <Select.Item value="made_to_order">
                        Made to Order (printed on demand, zero stock allowed)
                      </Select.Item>
                    </Select.Content>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-prep-min">
                      Prep Min Days
                      {form.default_fulfillment_mode === "made_to_order"
                        ? " *"
                        : ""}
                    </Label>
                    <Input
                      id="ica-spec-prep-min"
                      type="number"
                      min={1}
                      step={1}
                      disabled={saveSpecMutation.isPending}
                      value={form.default_prep_min_days}
                      onChange={(e) => {
                        setForm({
                          ...form,
                          default_prep_min_days: e.target.value,
                        })
                        setErrors((prev) => ({
                          ...prev,
                          default_prep_min_days: undefined,
                        }))
                      }}
                    />
                    {errors.default_prep_min_days && (
                      <Text
                        size="small"
                        leading="compact"
                        className="text-ui-fg-error"
                      >
                        {errors.default_prep_min_days}
                      </Text>
                    )}
                  </div>

                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-prep-max">
                      Prep Max Days
                      {form.default_fulfillment_mode === "made_to_order"
                        ? " *"
                        : ""}
                    </Label>
                    <Input
                      id="ica-spec-prep-max"
                      type="number"
                      min={1}
                      step={1}
                      disabled={saveSpecMutation.isPending}
                      value={form.default_prep_max_days}
                      onChange={(e) => {
                        setForm({
                          ...form,
                          default_prep_max_days: e.target.value,
                        })
                        setErrors((prev) => ({
                          ...prev,
                          default_prep_max_days: undefined,
                        }))
                      }}
                    />
                    {errors.default_prep_max_days && (
                      <Text
                        size="small"
                        leading="compact"
                        className="text-ui-fg-error"
                      >
                        {errors.default_prep_max_days}
                      </Text>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex flex-col gap-y-0.5">
                    <Text size="small" leading="compact" weight="plus">
                      Product Active for Orders
                    </Text>
                    <Text
                      size="small"
                      leading="compact"
                      className="text-ui-fg-subtle"
                    >
                      Turning this off blocks purchases for all combinations of this product.
                    </Text>
                  </div>
                  <Switch
                    checked={form.is_active}
                    disabled={saveSpecMutation.isPending}
                    onCheckedChange={(checked) =>
                      setForm({ ...form, is_active: checked })
                    }
                  />
                </div>
              </div>

              <div className="flex flex-col gap-y-3 border-t border-ui-border-base pt-4">
                <Text size="small" leading="compact" weight="plus">
                  Optional Customer Details (EN & AR)
                </Text>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-finish">Finish (EN)</Label>
                    <Input
                      id="ica-spec-finish"
                      placeholder="e.g. Matte textured"
                      disabled={saveSpecMutation.isPending}
                      value={form.finish}
                      onChange={(e) =>
                        setForm({ ...form, finish: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-finish-ar">Finish (AR)</Label>
                    <Input
                      id="ica-spec-finish-ar"
                      dir="rtl"
                      disabled={saveSpecMutation.isPending}
                      value={form.finish_ar}
                      onChange={(e) =>
                        setForm({ ...form, finish_ar: e.target.value })
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-contents">Contents (EN)</Label>
                    <Input
                      id="ica-spec-contents"
                      placeholder="e.g. 1 organizer + 1 removable drawer"
                      disabled={saveSpecMutation.isPending}
                      value={form.contents}
                      onChange={(e) =>
                        setForm({ ...form, contents: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-contents-ar">Contents (AR)</Label>
                    <Input
                      id="ica-spec-contents-ar"
                      dir="rtl"
                      disabled={saveSpecMutation.isPending}
                      value={form.contents_ar}
                      onChange={(e) =>
                        setForm({ ...form, contents_ar: e.target.value })
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-assembly">Assembly (EN)</Label>
                    <Input
                      id="ica-spec-assembly"
                      placeholder="e.g. No assembly required"
                      disabled={saveSpecMutation.isPending}
                      value={form.assembly}
                      onChange={(e) =>
                        setForm({ ...form, assembly: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-assembly-ar">Assembly (AR)</Label>
                    <Input
                      id="ica-spec-assembly-ar"
                      dir="rtl"
                      disabled={saveSpecMutation.isPending}
                      value={form.assembly_ar}
                      onChange={(e) =>
                        setForm({ ...form, assembly_ar: e.target.value })
                      }
                    />
                  </div>

                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-use">Intended Use (EN)</Label>
                    <Input
                      id="ica-spec-use"
                      placeholder="e.g. Indoor desk organization"
                      disabled={saveSpecMutation.isPending}
                      value={form.intended_use}
                      onChange={(e) =>
                        setForm({ ...form, intended_use: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-use-ar">Intended Use (AR)</Label>
                    <Input
                      id="ica-spec-use-ar"
                      dir="rtl"
                      disabled={saveSpecMutation.isPending}
                      value={form.intended_use_ar}
                      onChange={(e) =>
                        setForm({ ...form, intended_use_ar: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-care">Care Instructions (EN)</Label>
                    <Textarea
                      id="ica-spec-care"
                      rows={3}
                      placeholder="Wipe with dry cloth; keep away from heat above 50°C."
                      disabled={saveSpecMutation.isPending}
                      value={form.care}
                      onChange={(e) =>
                        setForm({ ...form, care: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <Label htmlFor="ica-spec-care-ar">
                      Care Instructions (AR)
                    </Label>
                    <Textarea
                      id="ica-spec-care-ar"
                      dir="rtl"
                      rows={3}
                      disabled={saveSpecMutation.isPending}
                      value={form.care_ar}
                      onChange={(e) =>
                        setForm({ ...form, care_ar: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          </Drawer.Body>

          <Drawer.Footer>
            <div className="flex items-center justify-end gap-x-2">
              <Drawer.Close asChild>
                <Button
                  size="small"
                  variant="secondary"
                  disabled={saveSpecMutation.isPending}
                >
                  Cancel
                </Button>
              </Drawer.Close>
              <Button
                size="small"
                onClick={handleSubmit}
                isLoading={saveSpecMutation.isPending}
                disabled={saveSpecMutation.isPending}
              >
                Save Specifications
              </Button>
            </div>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>

      <Drawer open={guideOpen} onOpenChange={setGuideOpen}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Description Template & Photo Guidance</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex-1 overflow-auto p-6">
            <div className="flex flex-col gap-y-6">
              <div className="flex flex-col gap-y-2">
                <div className="flex items-center gap-x-2">
                  <InformationCircle className="text-ui-fg-subtle" />
                  <Text size="small" leading="compact" weight="plus">
                    Product Description Helper Template
                  </Text>
                </div>
                <Text
                  size="small"
                  leading="compact"
                  className="text-ui-fg-subtle"
                >
                  Keep descriptions consistent across ICA Prints products by covering use, capacity, dimensions, material, contents, and heat/layer-line care.
                </Text>
                <Textarea
                  readOnly
                  rows={14}
                  value={ICA_DESCRIPTION_TEMPLATE}
                />
                <div className="flex items-center gap-x-2 pt-1">
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={handleCopyTemplate}
                  >
                    {copied ? <Check /> : <DocumentText />}
                    {copied ? "Copied" : "Copy Template"}
                  </Button>
                  <Button
                    size="small"
                    onClick={handleInsertTemplate}
                    isLoading={applyTemplateMutation.isPending}
                    disabled={applyTemplateMutation.isPending}
                  >
                    Insert into Product Description
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-y-2 border-t border-ui-border-base pt-5">
                <div className="flex items-center gap-x-2">
                  <Photo className="text-ui-fg-subtle" />
                  <Text size="small" leading="compact" weight="plus">
                    Photo & Variant Gallery Guidance
                  </Text>
                </div>
                <div className="flex flex-col gap-y-2">
                  {ICA_PHOTO_GUIDANCE.map((tip) => (
                    <div
                      key={tip}
                      className="rounded-md bg-ui-bg-subtle px-4 py-3"
                    >
                      <Text
                        size="small"
                        leading="compact"
                        className="text-ui-fg-subtle"
                      >
                        {tip}
                      </Text>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Drawer.Body>
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button size="small" variant="secondary">
                Close
              </Button>
            </Drawer.Close>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details",
})

export default IcaProductPrintSpecWidget
