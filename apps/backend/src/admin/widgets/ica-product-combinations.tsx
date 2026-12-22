import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import {
  EllipsisHorizontal,
  Pause,
  PencilSquare,
  PlaySolid,
  Plus,
  Spinner,
  SquareTwoStack,
  Trash,
} from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  DropdownMenu,
  FocusModal,
  Heading,
  IconButton,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import {
  CombinationFormErrors,
  CombinationFormState,
  combinationFormToPayload,
  IcaCombinationForm,
  RegionRowState,
  validateCombinationForm,
} from "../components/ica-combination-form"
import { IcaSwatchPreview } from "../components/ica-swatch-preview"
import { sdk } from "../lib/client"
import {
  AdminColorSwatch,
  AdminProductPrintSpecResponse,
  AdminProductVariantRow,
  getErrorMessage,
} from "../lib/ica-catalog-types"

type ColorsResponse = {
  colors: AdminColorSwatch[]
  count: number
}

function buildDefaultRegions(
  variants: AdminProductVariantRow[],
  colors: AdminColorSwatch[]
): RegionRowState[] {
  const activeColorId = colors.find((c) => !c.is_archived)?.id ?? ""
  const reference = variants.find((v) => v.print_config?.regions.length)

  if (reference?.print_config?.regions.length) {
    return reference.print_config.regions.map((reg, idx) => ({
      key: `tmpl_${idx}_${Date.now()}`,
      region_name: reg.region_name,
      region_name_ar: reg.region_name_ar ?? "",
      color_swatch_id: activeColorId,
    }))
  }

  return [
    {
      key: `init_0_${Date.now()}`,
      region_name: "Body",
      region_name_ar: "الجسم",
      color_swatch_id: activeColorId,
    },
  ]
}

function variantToFormState(
  variant: AdminProductVariantRow,
  defaultRegions: RegionRowState[],
  duplicate = false
): CombinationFormState {
  const config = variant.print_config
  const regions: RegionRowState[] = config?.regions.length
    ? config.regions.map((r, idx) => ({
        key: `edit_${r.id}_${idx}_${Date.now()}`,
        region_name: r.region_name,
        region_name_ar: r.region_name_ar ?? "",
        color_swatch_id: r.color.id,
      }))
    : defaultRegions

  return {
    ...(duplicate ? {} : { variant_id: variant.variant_id }),
    combination_name: duplicate
      ? `${config?.combination_name ?? variant.title} Copy`
      : (config?.combination_name ?? variant.title),
    combination_name_ar: config?.combination_name_ar ?? "",
    sku: duplicate ? "" : (variant.sku ?? ""),
    egp_price: variant.egp_price !== null ? String(variant.egp_price) : "",
    fulfillment_mode_override: variant.fulfillment_mode_override ?? "inherit",
    is_paused: duplicate ? false : variant.is_paused,
    prep_min_days_override:
      variant.prep_min_days_override !== null
        ? String(variant.prep_min_days_override)
        : "",
    prep_max_days_override:
      variant.prep_max_days_override !== null
        ? String(variant.prep_max_days_override)
        : "",
    max_mto_quantity:
      variant.max_mto_quantity !== null ? String(variant.max_mto_quantity) : "",
    stocked_quantity: String(variant.stocked_quantity ?? 0),
    image_ids: duplicate ? [] : [...variant.image_ids],
    regions,
  }
}

const IcaProductCombinationsWidget = ({
  data: product,
}: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()

  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createModalTitle, setCreateModalTitle] = useState("Add Combination")
  const [createForm, setCreateForm] = useState<CombinationFormState | null>(
    null
  )
  const [createErrors, setCreateErrors] = useState<CombinationFormErrors>({})

  const [editingVariant, setEditingVariant] =
    useState<AdminProductVariantRow | null>(null)
  const [editForm, setEditForm] = useState<CombinationFormState | null>(null)
  const [editErrors, setEditErrors] = useState<CombinationFormErrors>({})

  // Display query 1: product specs, native variants, images & configs (loads on mount)
  const { data, isLoading } = useQuery<AdminProductPrintSpecResponse>({
    queryKey: ["ica-product-print-spec", product.id],
    queryFn: () =>
      sdk.client.fetch<AdminProductPrintSpecResponse>(
        `/admin/ica-catalog/products/${product.id}/print-spec`
      ),
  })

  // Display query 2: color registry for assignment dropdowns
  const { data: colorsData } = useQuery<ColorsResponse>({
    queryKey: ["ica-colors", true, "all"],
    queryFn: () =>
      sdk.client.fetch<ColorsResponse>(
        "/admin/ica-catalog/colors?include_archived=true"
      ),
  })

  const colors = colorsData?.colors ?? []
  const spec = data?.print_spec ?? null
  const variants = data?.variants ?? []
  const productImages = data?.product_images ?? []

  const saveCombinationMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof combinationFormToPayload>) =>
      sdk.client.fetch(
        `/admin/ica-catalog/products/${product.id}/combinations`,
        {
          method: "POST",
          body: payload,
        }
      ),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["ica-product-print-spec", product.id],
      })
      queryClient.invalidateQueries({ queryKey: ["product", product.id] })
      queryClient.invalidateQueries({ queryKey: ["ica-colors"] })
      toast.success(
        variables.variant_id ? "Combination updated" : "Combination created"
      )
      setCreateModalOpen(false)
      setCreateForm(null)
      setCreateErrors({})
      setEditingVariant(null)
      setEditForm(null)
      setEditErrors({})
    },
    onError: (error, variables) => {
      const message = getErrorMessage(error, "Failed to save combination")
      if (variables.variant_id) {
        setEditErrors({ form: message })
      } else {
        setCreateErrors({ form: message })
      }
      toast.error(message)
    },
  })

  const togglePauseMutation = useMutation({
    mutationFn: (variant: AdminProductVariantRow) => {
      const config = variant.print_config
      if (!config) {
        throw new Error("Configure this combination before toggling pause.")
      }
      return sdk.client.fetch(
        `/admin/ica-catalog/variants/${variant.variant_id}/print-config`,
        {
          method: "POST",
          body: {
            combination_name: config.combination_name,
            combination_name_ar: config.combination_name_ar,
            fulfillment_mode_override: variant.fulfillment_mode_override,
            is_paused: !variant.is_paused,
            prep_min_days_override: variant.prep_min_days_override,
            prep_max_days_override: variant.prep_max_days_override,
            max_mto_quantity: variant.max_mto_quantity,
            region_assignments: config.regions.map((r, idx) => ({
              region_name: r.region_name,
              region_name_ar: r.region_name_ar,
              color_swatch_id: r.color.id,
              rank: idx,
            })),
          },
        }
      )
    },
    onSuccess: (_, variant) => {
      queryClient.invalidateQueries({
        queryKey: ["ica-product-print-spec", product.id],
      })
      toast.success(
        variant.is_paused ? "Combination resumed" : "Combination paused"
      )
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to toggle pause status"))
    },
  })

  const deleteVariantMutation = useMutation({
    mutationFn: (variantId: string) =>
      sdk.admin.product.deleteVariant(product.id, variantId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["ica-product-print-spec", product.id],
      })
      queryClient.invalidateQueries({ queryKey: ["product", product.id] })
      queryClient.invalidateQueries({ queryKey: ["ica-colors"] })
      toast.success("Combination deleted")
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to delete combination"))
    },
  })

  const handleOpenCreate = () => {
    if (!spec) {
      toast.error(
        "Save Physical Specifications & Fulfillment first before adding combinations."
      )
      return
    }
    if (!colors.some((c) => !c.is_archived)) {
      toast.error(
        "Create at least one active color in the Colors section first."
      )
      return
    }
    setCreateModalTitle("Add Color Combination")
    setCreateForm({
      combination_name: "",
      combination_name_ar: "",
      sku: "",
      egp_price: "",
      fulfillment_mode_override: "inherit",
      is_paused: false,
      prep_min_days_override: "",
      prep_max_days_override: "",
      max_mto_quantity: "",
      stocked_quantity: "0",
      image_ids: [],
      regions: buildDefaultRegions(variants, colors),
    })
    setCreateErrors({})
    setCreateModalOpen(true)
  }

  const handleOpenDuplicate = (variant: AdminProductVariantRow) => {
    if (!spec) {
      toast.error("Save Physical Specifications first.")
      return
    }
    setCreateModalTitle(
      `Duplicate: ${variant.print_config?.combination_name ?? variant.title}`
    )
    setCreateForm(
      variantToFormState(
        variant,
        buildDefaultRegions(variants, colors),
        true
      )
    )
    setCreateErrors({})
    setCreateModalOpen(true)
  }

  const handleOpenEdit = (variant: AdminProductVariantRow) => {
    if (!spec) {
      toast.error("Save Physical Specifications first.")
      return
    }
    setEditingVariant(variant)
    setEditForm(
      variantToFormState(
        variant,
        buildDefaultRegions(variants, colors),
        false
      )
    )
    setEditErrors({})
  }

  const handleDelete = async (variant: AdminProductVariantRow) => {
    const label = variant.print_config?.combination_name ?? variant.title
    const confirmed = await prompt({
      title: `Delete combination '${label}'?`,
      description:
        "This removes the variant and its region color assignments from this product.",
      confirmText: "Delete",
      cancelText: "Cancel",
    })
    if (confirmed) {
      deleteVariantMutation.mutate(variant.variant_id)
    }
  }

  const handleCreateSubmit = () => {
    if (!createForm) {
      return
    }
    const validationErrors = validateCombinationForm(createForm, spec)
    if (Object.keys(validationErrors).length > 0) {
      setCreateErrors(validationErrors)
      return
    }
    setCreateErrors({})
    saveCombinationMutation.mutate(combinationFormToPayload(createForm))
  }

  const handleEditSubmit = () => {
    if (!editForm) {
      return
    }
    const validationErrors = validateCombinationForm(editForm, spec)
    if (Object.keys(validationErrors).length > 0) {
      setEditErrors(validationErrors)
      return
    }
    setEditErrors({})
    saveCombinationMutation.mutate(combinationFormToPayload(editForm))
  }

  const editSavedColorIds = useMemo(
    () =>
      new Set(
        (editingVariant?.print_config?.regions ?? []).map((r) => r.color.id)
      ),
    [editingVariant]
  )

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Combinations & Region Colors</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Manage color combinations, ordered printed regions, EGP pricing, variant photos, stock, and pause controls.
          </Text>
        </div>
        <Button size="small" onClick={handleOpenCreate}>
          <Plus />
          Add Combination
        </Button>
      </div>

      <div className="px-6 py-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner className="animate-spin text-ui-fg-subtle" />
          </div>
        ) : variants.length === 0 ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            No combinations added yet. Click &ldquo;Add Combination&rdquo; to create your first color combination.
          </Text>
        ) : (
          <div className="flex flex-col gap-2">
            {variants.map((variant) => {
              const config = variant.print_config
              const availability = config?.availability
              return (
                <div
                  key={variant.variant_id}
                  className="shadow-elevation-card-rest bg-ui-bg-component flex flex-col gap-3 rounded-md px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <IcaSwatchPreview
                        size="md"
                        paused={variant.is_paused}
                        colors={config?.swatch_colors ?? []}
                      />
                      {variant.thumbnail && (
                        <img
                          src={variant.thumbnail}
                          alt={config?.combination_name ?? variant.title}
                          className="size-10 shrink-0 rounded-md border border-ui-border-base object-cover"
                        />
                      )}
                      <div className="flex flex-col gap-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Text size="small" leading="compact" weight="plus">
                            {config?.combination_name ?? variant.title}
                            {config?.combination_name_ar
                              ? ` · ${config.combination_name_ar}`
                              : ""}
                          </Text>
                          {config?.is_multicolor && (
                            <Badge size="2xsmall" color="purple">
                              Multicolor
                            </Badge>
                          )}
                          {!config ? (
                            <Badge size="2xsmall" color="orange">
                              Unconfigured
                            </Badge>
                          ) : variant.is_paused ? (
                            <Badge size="2xsmall" color="orange">
                              Paused
                            </Badge>
                          ) : availability?.mode === "ready_to_ship" ? (
                            <Badge
                              size="2xsmall"
                              color={
                                availability.available_stock > 0
                                  ? "green"
                                  : "red"
                              }
                            >
                              Ready to Ship ({availability.available_stock} avail)
                            </Badge>
                          ) : (
                            <Badge size="2xsmall" color="blue">
                              Made to Order
                              {availability?.prep_min_days &&
                              availability?.prep_max_days
                                ? ` (${availability.prep_min_days}–${availability.prep_max_days}d)`
                                : ""}
                            </Badge>
                          )}
                        </div>
                        <Text
                          size="small"
                          leading="compact"
                          className="text-ui-fg-subtle"
                        >
                          SKU: {variant.sku || "—"} ·{" "}
                          {variant.egp_price !== null
                            ? `${variant.egp_price} EGP`
                            : "No EGP price"}{" "}
                          · {variant.image_ids.length} variant photo
                          {variant.image_ids.length === 1 ? "" : "s"}
                        </Text>
                      </div>
                    </div>

                    <div className="flex items-center gap-x-1">
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => handleOpenEdit(variant)}
                      >
                        <PencilSquare />
                        {config ? "Edit" : "Configure"}
                      </Button>

                      <DropdownMenu>
                        <DropdownMenu.Trigger asChild>
                          <IconButton size="small" variant="transparent">
                            <EllipsisHorizontal />
                          </IconButton>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Content>
                          <DropdownMenu.Item
                            className="gap-x-2"
                            onClick={() => handleOpenDuplicate(variant)}
                          >
                            <SquareTwoStack className="text-ui-fg-subtle" />
                            Duplicate with new SKU
                          </DropdownMenu.Item>
                          {config && (
                            <DropdownMenu.Item
                              className="gap-x-2"
                              disabled={togglePauseMutation.isPending}
                              onClick={() =>
                                togglePauseMutation.mutate(variant)
                              }
                            >
                              {variant.is_paused ? (
                                <>
                                  <PlaySolid className="text-ui-fg-subtle" />
                                  Resume
                                </>
                              ) : (
                                <>
                                  <Pause className="text-ui-fg-subtle" />
                                  Pause
                                </>
                              )}
                            </DropdownMenu.Item>
                          )}
                          <DropdownMenu.Separator />
                          <DropdownMenu.Item
                            className="gap-x-2"
                            disabled={deleteVariantMutation.isPending}
                            onClick={() => handleDelete(variant)}
                          >
                            <Trash className="text-ui-fg-subtle" />
                            Delete
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu>
                    </div>
                  </div>

                  {config && config.regions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-ui-border-base pt-2">
                      {config.regions.map((region) => (
                        <div
                          key={region.id}
                          className="flex items-center gap-x-1.5 rounded-full border border-ui-border-base bg-ui-bg-subtle px-2.5 py-1"
                        >
                          <IcaSwatchPreview size="sm" colors={[region.color]} />
                          <Text size="small" leading="compact">
                            <span className="text-ui-fg-subtle">
                              {region.region_name}:
                            </span>{" "}
                            {region.color.name}
                          </Text>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* FocusModal for Creating or Duplicating a Combination */}
      <FocusModal
        open={createModalOpen}
        onOpenChange={(open) => {
          setCreateModalOpen(open)
          if (!open) {
            setCreateErrors({})
          }
        }}
      >
        <FocusModal.Content>
          <div className="flex h-full flex-col overflow-hidden">
            <FocusModal.Header>
              <div className="flex items-center justify-end gap-x-2">
                <FocusModal.Close asChild>
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={saveCombinationMutation.isPending}
                  >
                    Cancel
                  </Button>
                </FocusModal.Close>
                <Button
                  size="small"
                  onClick={handleCreateSubmit}
                  isLoading={saveCombinationMutation.isPending}
                  disabled={saveCombinationMutation.isPending}
                >
                  Save Combination
                </Button>
              </div>
            </FocusModal.Header>

            <FocusModal.Body className="flex-1 overflow-auto px-6 py-6">
              <div className="mx-auto flex max-w-3xl flex-col gap-y-5">
                <div className="flex flex-col gap-y-1">
                  <Heading level="h2">{createModalTitle}</Heading>
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    Assign region colors, SKU, EGP pricing, variant photos, and fulfillment overrides in one step.
                  </Text>
                </div>
                {createForm && (
                  <IcaCombinationForm
                    form={createForm}
                    errors={createErrors}
                    disabled={saveCombinationMutation.isPending}
                    colors={colors}
                    savedColorIds={new Set()}
                    productSpec={spec}
                    productImages={productImages}
                    onChange={setCreateForm}
                    onClearError={(field) =>
                      setCreateErrors((prev) => ({
                        ...prev,
                        [field]: undefined,
                      }))
                    }
                  />
                )}
              </div>
            </FocusModal.Body>
          </div>
        </FocusModal.Content>
      </FocusModal>

      {/* Drawer for Editing an Existing Combination */}
      <Drawer
        open={Boolean(editingVariant)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingVariant(null)
            setEditForm(null)
            setEditErrors({})
          }
        }}
      >
        <Drawer.Content className="max-w-2xl">
          <Drawer.Header>
            <Drawer.Title>
              Edit Combination
              {editingVariant
                ? `: ${editingVariant.print_config?.combination_name ?? editingVariant.title}`
                : ""}
            </Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex-1 overflow-auto p-6">
            {editForm && (
              <IcaCombinationForm
                form={editForm}
                errors={editErrors}
                disabled={saveCombinationMutation.isPending}
                colors={colors}
                savedColorIds={editSavedColorIds}
                productSpec={spec}
                productImages={productImages}
                onChange={setEditForm}
                onClearError={(field) =>
                  setEditErrors((prev) => ({ ...prev, [field]: undefined }))
                }
              />
            )}
          </Drawer.Body>
          <Drawer.Footer>
            <div className="flex items-center justify-end gap-x-2">
              <Drawer.Close asChild>
                <Button
                  size="small"
                  variant="secondary"
                  disabled={saveCombinationMutation.isPending}
                >
                  Cancel
                </Button>
              </Drawer.Close>
              <Button
                size="small"
                onClick={handleEditSubmit}
                isLoading={saveCombinationMutation.isPending}
                disabled={saveCombinationMutation.isPending}
              >
                Save Changes
              </Button>
            </div>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details",
})

export default IcaProductCombinationsWidget
