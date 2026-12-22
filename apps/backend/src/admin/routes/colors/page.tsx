import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  ArchiveBox,
  EllipsisHorizontal,
  PencilSquare,
  Plus,
  Spinner,
  Swatch,
  Trash,
} from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  createDataTableColumnHelper,
  DataTable,
  DataTablePaginationState,
  Drawer,
  DropdownMenu,
  FocusModal,
  Heading,
  IconButton,
  Input,
  Label,
  Select,
  Switch,
  Text,
  toast,
  useDataTable,
  usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ChangeEvent, useMemo, useState } from "react"
import { IcaSwatchPreview } from "../../components/ica-swatch-preview"
import { sdk } from "../../lib/client"
import {
  AdminColorSwatch,
  getErrorMessage,
  ICA_COLOR_FAMILIES,
  IcaColorFamily,
  slugifyColorName,
} from "../../lib/ica-catalog-types"

type ColorsResponse = {
  colors: AdminColorSwatch[]
  count: number
}

type ColorFormState = {
  slug: string
  slugEditedManually: boolean
  name: string
  name_ar: string
  family: IcaColorFamily
  hex: string
  swatch_image_url: string
  fallback_hex: string
  finish: string
  finish_ar: string
  is_archived: boolean
}

type ColorFormErrors = Partial<Record<keyof ColorFormState | "form", string>>

const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const EMPTY_COLOR_FORM: ColorFormState = {
  slug: "",
  slugEditedManually: false,
  name: "",
  name_ar: "",
  family: "black",
  hex: "#111827",
  swatch_image_url: "",
  fallback_hex: "",
  finish: "",
  finish_ar: "",
  is_archived: false,
}

function colorToFormState(color: AdminColorSwatch): ColorFormState {
  return {
    slug: color.slug,
    slugEditedManually: true,
    name: color.name,
    name_ar: color.name_ar ?? "",
    family: color.family,
    hex: color.hex ?? "",
    swatch_image_url: color.swatch_image_url ?? "",
    fallback_hex: color.fallback_hex ?? "",
    finish: color.finish ?? "",
    finish_ar: color.finish_ar ?? "",
    is_archived: color.is_archived,
  }
}

function validateColorForm(form: ColorFormState): ColorFormErrors {
  const errors: ColorFormErrors = {}
  const trimmedName = form.name.trim()
  const trimmedSlug = form.slug.trim()
  const trimmedHex = form.hex.trim()
  const trimmedImage = form.swatch_image_url.trim()
  const trimmedFallback = form.fallback_hex.trim()

  if (!trimmedName) {
    errors.name = "English display name is required."
  }
  if (!trimmedSlug) {
    errors.slug = "Slug is required."
  } else if (!SLUG_REGEX.test(trimmedSlug)) {
    errors.slug = "Slug must be lowercase kebab-case (e.g. matte-black)."
  }
  if (!trimmedHex && !trimmedImage) {
    errors.hex = "Provide a #RRGGBB hex color or a swatch texture image URL."
  }
  if (trimmedHex && !HEX_REGEX.test(trimmedHex)) {
    errors.hex = "Hex color must match #RRGGBB (e.g. #111827)."
  }
  if (trimmedFallback && !HEX_REGEX.test(trimmedFallback)) {
    errors.fallback_hex = "Fallback hex must match #RRGGBB."
  }
  if (trimmedImage) {
    try {
      new URL(trimmedImage)
    } catch {
      errors.swatch_image_url = "Swatch image must be a valid URL."
    }
  }
  return errors
}

function formStateToPayload(form: ColorFormState) {
  return {
    slug: form.slug.trim(),
    name: form.name.trim(),
    name_ar: form.name_ar.trim() || null,
    family: form.family,
    hex: form.hex.trim() || null,
    swatch_image_url: form.swatch_image_url.trim() || null,
    fallback_hex: form.fallback_hex.trim() || null,
    finish: form.finish.trim() || null,
    finish_ar: form.finish_ar.trim() || null,
    is_archived: form.is_archived,
  }
}

type ColorFormFieldsProps = {
  form: ColorFormState
  errors: ColorFormErrors
  disabled: boolean
  isEdit: boolean
  onChange: (next: ColorFormState) => void
  onClearError: (field: keyof ColorFormErrors) => void
}

const ColorFormFields = ({
  form,
  errors,
  disabled,
  isEdit,
  onChange,
  onClearError,
}: ColorFormFieldsProps) => {
  const [uploading, setUploading] = useState(false)

  const handleTextureUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) {
      return
    }
    setUploading(true)
    try {
      const response = await sdk.admin.upload.create({ files: [file] })
      const uploadedUrl = response.files?.[0]?.url
      if (uploadedUrl) {
        onChange({ ...form, swatch_image_url: uploadedUrl })
        onClearError("swatch_image_url")
        onClearError("hex")
        toast.success("Swatch texture image uploaded")
      }
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to upload swatch image"))
    } finally {
      setUploading(false)
      e.target.value = ""
    }
  }

  return (
    <div className="flex flex-col gap-y-4">
      {errors.form && (
        <div className="rounded-md border border-ui-border-error bg-ui-bg-subtle px-4 py-3">
          <Text size="small" leading="compact" className="text-ui-fg-error">
            {errors.form}
          </Text>
        </div>
      )}

      <div className="flex items-center gap-x-3 rounded-md border border-ui-border-base bg-ui-bg-subtle px-4 py-3">
        <IcaSwatchPreview
          size="lg"
          paused={form.is_archived}
          colors={[
            {
              id: "preview",
              name: form.name || "Preview",
              hex: HEX_REGEX.test(form.hex.trim()) ? form.hex.trim() : null,
              swatch_image_url: form.swatch_image_url.trim() || null,
              fallback_hex: HEX_REGEX.test(form.fallback_hex.trim())
                ? form.fallback_hex.trim()
                : null,
            },
          ]}
        />
        <div className="flex flex-col gap-y-0.5">
          <Text size="small" leading="compact" weight="plus">
            {form.name.trim() || "Color Preview"}
            {form.name_ar.trim() ? ` · ${form.name_ar.trim()}` : ""}
          </Text>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Family: {form.family}
            {form.finish.trim() ? ` · ${form.finish.trim()}` : ""}
          </Text>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-color-name">Display Name (EN) *</Label>
          <Input
            id="ica-color-name"
            placeholder="e.g. Silk Gold"
            disabled={disabled}
            value={form.name}
            onChange={(e) => {
              const nextName = e.target.value
              onChange({
                ...form,
                name: nextName,
                slug: form.slugEditedManually
                  ? form.slug
                  : slugifyColorName(nextName),
              })
              onClearError("name")
              if (!form.slugEditedManually) {
                onClearError("slug")
              }
            }}
          />
          {errors.name && (
            <Text size="small" leading="compact" className="text-ui-fg-error">
              {errors.name}
            </Text>
          )}
        </div>

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-color-name-ar">Display Name (AR)</Label>
          <Input
            id="ica-color-name-ar"
            dir="rtl"
            placeholder="مثال: ذهبي حريري"
            disabled={disabled}
            value={form.name_ar}
            onChange={(e) => onChange({ ...form, name_ar: e.target.value })}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-color-slug">Slug *</Label>
          <Input
            id="ica-color-slug"
            placeholder="e.g. silk-gold"
            disabled={disabled}
            value={form.slug}
            onChange={(e) => {
              onChange({
                ...form,
                slug: e.target.value,
                slugEditedManually: true,
              })
              onClearError("slug")
            }}
          />
          {errors.slug && (
            <Text size="small" leading="compact" className="text-ui-fg-error">
              {errors.slug}
            </Text>
          )}
        </div>

        <div className="flex flex-col gap-y-2">
          <Label>Filter Family *</Label>
          <Select
            disabled={disabled}
            value={form.family}
            onValueChange={(value) =>
              onChange({ ...form, family: value as IcaColorFamily })
            }
          >
            <Select.Trigger>
              <Select.Value placeholder="Select family" />
            </Select.Trigger>
            <Select.Content>
              {ICA_COLOR_FAMILIES.map((family) => (
                <Select.Item key={family} value={family}>
                  {family.charAt(0).toUpperCase() + family.slice(1)}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-color-finish">Finish (EN)</Label>
          <Input
            id="ica-color-finish"
            placeholder="e.g. Matte, Silk, Glossy"
            disabled={disabled}
            value={form.finish}
            onChange={(e) => onChange({ ...form, finish: e.target.value })}
          />
        </div>

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-color-finish-ar">Finish (AR)</Label>
          <Input
            id="ica-color-finish-ar"
            dir="rtl"
            placeholder="مثال: مطفي، حريري"
            disabled={disabled}
            value={form.finish_ar}
            onChange={(e) => onChange({ ...form, finish_ar: e.target.value })}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-color-hex">Hex Color (#RRGGBB)</Label>
          <div className="flex items-center gap-x-2">
            <input
              type="color"
              aria-label="Pick hex color"
              disabled={disabled}
              value={HEX_REGEX.test(form.hex) ? form.hex : "#111827"}
              onChange={(e) => {
                onChange({ ...form, hex: e.target.value.toUpperCase() })
                onClearError("hex")
              }}
              className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-ui-border-base bg-transparent p-0.5"
            />
            <Input
              id="ica-color-hex"
              placeholder="#D4AF37"
              disabled={disabled}
              value={form.hex}
              onChange={(e) => {
                onChange({ ...form, hex: e.target.value })
                onClearError("hex")
              }}
            />
          </div>
          {errors.hex && (
            <Text size="small" leading="compact" className="text-ui-fg-error">
              {errors.hex}
            </Text>
          )}
        </div>

        <div className="flex flex-col gap-y-2">
          <Label htmlFor="ica-color-fallback-hex">Fallback Hex (optional)</Label>
          <Input
            id="ica-color-fallback-hex"
            placeholder="#D4AF37"
            disabled={disabled}
            value={form.fallback_hex}
            onChange={(e) => {
              onChange({ ...form, fallback_hex: e.target.value })
              onClearError("fallback_hex")
            }}
          />
          {errors.fallback_hex && (
            <Text size="small" leading="compact" className="text-ui-fg-error">
              {errors.fallback_hex}
            </Text>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-y-2">
        <Label htmlFor="ica-color-texture-url">
          Swatch Texture Image URL (optional — for marble, sparkle, wood, dual-color silk)
        </Label>
        <div className="flex items-center gap-x-2">
          <Input
            id="ica-color-texture-url"
            placeholder="https://..."
            disabled={disabled || uploading}
            value={form.swatch_image_url}
            onChange={(e) => {
              onChange({ ...form, swatch_image_url: e.target.value })
              onClearError("swatch_image_url")
              onClearError("hex")
            }}
          />
          <label className="shrink-0">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={disabled || uploading}
              onChange={handleTextureUpload}
            />
            <Button
              type="button"
              size="small"
              variant="secondary"
              asChild
              isLoading={uploading}
              disabled={disabled || uploading}
            >
              <span>Upload</span>
            </Button>
          </label>
        </div>
        {errors.swatch_image_url && (
          <Text size="small" leading="compact" className="text-ui-fg-error">
            {errors.swatch_image_url}
          </Text>
        )}
      </div>

      {isEdit && (
        <div className="flex items-center justify-between rounded-md border border-ui-border-base px-4 py-3">
          <div className="flex flex-col gap-y-0.5">
            <Text size="small" leading="compact" weight="plus">
              Archive Color
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Archived colors remain intact on existing products but cannot be assigned to new combinations.
            </Text>
          </div>
          <Switch
            checked={form.is_archived}
            disabled={disabled}
            onCheckedChange={(checked) =>
              onChange({ ...form, is_archived: checked })
            }
          />
        </div>
      )}
    </div>
  )
}

const columnHelper = createDataTableColumnHelper<AdminColorSwatch>()

const ColorsPage = () => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()

  const [includeArchived, setIncludeArchived] = useState(true)
  const [familyFilter, setFamilyFilter] = useState<string>("all")
  const [searchValue, setSearchValue] = useState("")
  const [pagination, setPagination] = useState<DataTablePaginationState>({
    pageIndex: 0,
    pageSize: 15,
  })

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<ColorFormState>(EMPTY_COLOR_FORM)
  const [createErrors, setCreateErrors] = useState<ColorFormErrors>({})

  const [editingColor, setEditingColor] = useState<AdminColorSwatch | null>(null)
  const [editForm, setEditForm] = useState<ColorFormState>(EMPTY_COLOR_FORM)
  const [editErrors, setEditErrors] = useState<ColorFormErrors>({})

  const { data, isLoading } = useQuery<ColorsResponse>({
    queryKey: ["ica-colors", includeArchived, familyFilter],
    queryFn: () => {
      const params = new URLSearchParams()
      params.set("include_archived", includeArchived ? "true" : "false")
      if (familyFilter !== "all") {
        params.set("family", familyFilter)
      }
      return sdk.client.fetch<ColorsResponse>(
        `/admin/ica-catalog/colors?${params.toString()}`
      )
    },
  })

  const createMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof formStateToPayload>) =>
      sdk.client.fetch<{ color: AdminColorSwatch }>("/admin/ica-catalog/colors", {
        method: "POST",
        body: payload,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ica-colors"] })
      toast.success("Color created")
      setCreateOpen(false)
      setCreateForm(EMPTY_COLOR_FORM)
      setCreateErrors({})
    },
    onError: (error) => {
      const message = getErrorMessage(error, "Failed to create color")
      setCreateErrors({ form: message })
      toast.error(message)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string
      payload: ReturnType<typeof formStateToPayload>
    }) =>
      sdk.client.fetch<{ color: AdminColorSwatch }>(
        `/admin/ica-catalog/colors/${id}`,
        {
          method: "POST",
          body: payload,
        }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ica-colors"] })
      queryClient.invalidateQueries({ queryKey: ["ica-product-print-spec"] })
      toast.success("Color updated")
      setEditingColor(null)
      setEditErrors({})
    },
    onError: (error) => {
      const message = getErrorMessage(error, "Failed to update color")
      setEditErrors({ form: message })
      toast.error(message)
    },
  })

  const toggleArchiveMutation = useMutation({
    mutationFn: ({ id, is_archived }: { id: string; is_archived: boolean }) =>
      sdk.client.fetch<{ color: AdminColorSwatch }>(
        `/admin/ica-catalog/colors/${id}`,
        {
          method: "POST",
          body: { is_archived },
        }
      ),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["ica-colors"] })
      toast.success(
        variables.is_archived ? "Color archived" : "Color restored to active"
      )
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to update archive state"))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/ica-catalog/colors/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ica-colors"] })
      toast.success("Color deleted")
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Cannot delete color"))
    },
  })

  const handleOpenEdit = (color: AdminColorSwatch) => {
    setEditingColor(color)
    setEditForm(colorToFormState(color))
    setEditErrors({})
  }

  const handleDelete = async (color: AdminColorSwatch) => {
    if (color.reference_count > 0) {
      toast.error(
        `Cannot delete '${color.name}' because it is used in ${color.reference_count} region(s). Archive it instead.`
      )
      return
    }
    const confirmed = await prompt({
      title: `Delete ${color.name}?`,
      description:
        "This color is not used by any variant and will be permanently removed.",
      confirmText: "Delete",
      cancelText: "Cancel",
    })
    if (confirmed) {
      deleteMutation.mutate(color.id)
    }
  }

  const handleCreateSubmit = () => {
    const errors = validateColorForm(createForm)
    if (Object.keys(errors).length > 0) {
      setCreateErrors(errors)
      return
    }
    setCreateErrors({})
    createMutation.mutate(formStateToPayload(createForm))
  }

  const handleEditSubmit = () => {
    if (!editingColor) {
      return
    }
    const errors = validateColorForm(editForm)
    if (Object.keys(errors).length > 0) {
      setEditErrors(errors)
      return
    }
    setEditErrors({})
    updateMutation.mutate({
      id: editingColor.id,
      payload: formStateToPayload(editForm),
    })
  }

  const filteredColors = useMemo(() => {
    const all = data?.colors ?? []
    const q = searchValue.trim().toLowerCase()
    if (!q) {
      return all
    }
    return all.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.name_ar ?? "").toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.family.toLowerCase().includes(q) ||
        (c.finish ?? "").toLowerCase().includes(q)
    )
  }, [data?.colors, searchValue])

  const paginatedColors = useMemo(() => {
    const start = pagination.pageIndex * pagination.pageSize
    return filteredColors.slice(start, start + pagination.pageSize)
  }, [filteredColors, pagination.pageIndex, pagination.pageSize])

  const columns = useMemo(
    () => [
      columnHelper.accessor("name", {
        header: "Color",
        cell: ({ row }) => {
          const color = row.original
          return (
            <div className="flex items-center gap-x-3">
              <IcaSwatchPreview
                size="md"
                paused={color.is_archived}
                colors={[color]}
              />
              <div className="flex flex-col">
                <Text size="small" leading="compact" weight="plus">
                  {color.name}
                  {color.name_ar ? ` · ${color.name_ar}` : ""}
                </Text>
                <Text
                  size="small"
                  leading="compact"
                  className="text-ui-fg-subtle"
                >
                  {color.slug}
                  {color.hex ? ` · ${color.hex}` : ""}
                </Text>
              </div>
            </div>
          )
        },
      }),
      columnHelper.accessor("family", {
        header: "Family",
        cell: ({ getValue }) => (
          <Badge size="2xsmall" color="grey">
            {getValue()}
          </Badge>
        ),
      }),
      columnHelper.accessor("finish", {
        header: "Finish",
        cell: ({ row }) => {
          const { finish, finish_ar } = row.original
          if (!finish && !finish_ar) {
            return (
              <Text size="small" leading="compact" className="text-ui-fg-muted">
                —
              </Text>
            )
          }
          return (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {[finish, finish_ar].filter(Boolean).join(" · ")}
            </Text>
          )
        },
      }),
      columnHelper.accessor("reference_count", {
        header: "Usage",
        cell: ({ getValue }) => {
          const count = getValue()
          return (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {count === 0
                ? "Unused"
                : `${count} region${count === 1 ? "" : "s"}`}
            </Text>
          )
        },
      }),
      columnHelper.accessor("is_archived", {
        header: "Status",
        cell: ({ getValue }) =>
          getValue() ? (
            <Badge size="2xsmall" color="orange">
              Archived
            </Badge>
          ) : (
            <Badge size="2xsmall" color="green">
              Active
            </Badge>
          ),
      }),
      columnHelper.display({
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const color = row.original
          const canDelete = color.reference_count === 0
          return (
            <div className="flex justify-end">
              <DropdownMenu>
                <DropdownMenu.Trigger asChild>
                  <IconButton size="small" variant="transparent">
                    <EllipsisHorizontal />
                  </IconButton>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content>
                  <DropdownMenu.Item
                    className="gap-x-2"
                    onClick={() => handleOpenEdit(color)}
                  >
                    <PencilSquare className="text-ui-fg-subtle" />
                    Edit
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    className="gap-x-2"
                    onClick={() =>
                      toggleArchiveMutation.mutate({
                        id: color.id,
                        is_archived: !color.is_archived,
                      })
                    }
                  >
                    <ArchiveBox className="text-ui-fg-subtle" />
                    {color.is_archived ? "Unarchive" : "Archive"}
                  </DropdownMenu.Item>
                  <DropdownMenu.Separator />
                  <DropdownMenu.Item
                    className="gap-x-2"
                    disabled={!canDelete || deleteMutation.isPending}
                    onClick={() => handleDelete(color)}
                  >
                    <Trash className="text-ui-fg-subtle" />
                    {canDelete
                      ? "Delete"
                      : `In use (${color.reference_count}) — Archive instead`}
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu>
            </div>
          )
        },
      }),
    ],
    [deleteMutation.isPending]
  )

  const table = useDataTable({
    data: paginatedColors,
    columns,
    getRowId: (row) => row.id,
    rowCount: filteredColors.length,
    isLoading,
    search: {
      state: searchValue,
      onSearchChange: (val) => {
        setSearchValue(val)
        setPagination((prev) => ({ ...prev, pageIndex: 0 }))
      },
    },
    pagination: {
      state: pagination,
      onPaginationChange: setPagination,
    },
  })

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h1">Filament Colors</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Manage the centralized color registry used across product region assignments and storefront filters.
          </Text>
        </div>
        <Button
          size="small"
          onClick={() => {
            setCreateForm(EMPTY_COLOR_FORM)
            setCreateErrors({})
            setCreateOpen(true)
          }}
        >
          <Plus />
          Add Color
        </Button>
      </div>

      <div className="px-6 py-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner className="animate-spin text-ui-fg-subtle" />
          </div>
        ) : (
          <DataTable instance={table}>
            <DataTable.Toolbar className="flex flex-wrap items-center justify-between gap-3 px-0">
              <div className="flex flex-wrap items-center gap-3">
                <DataTable.Search placeholder="Search colors..." />
                <div className="w-40">
                  <Select
                    size="small"
                    value={familyFilter}
                    onValueChange={(value) => {
                      setFamilyFilter(value)
                      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
                    }}
                  >
                    <Select.Trigger>
                      <Select.Value placeholder="All families" />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="all">All families</Select.Item>
                      {ICA_COLOR_FAMILIES.map((family) => (
                        <Select.Item key={family} value={family}>
                          {family.charAt(0).toUpperCase() + family.slice(1)}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-x-2">
                <Switch
                  id="ica-show-archived"
                  checked={includeArchived}
                  onCheckedChange={setIncludeArchived}
                />
                <Label htmlFor="ica-show-archived">Show archived</Label>
              </div>
            </DataTable.Toolbar>
            <DataTable.Table />
            <DataTable.Pagination />
          </DataTable>
        )}
      </div>

      <FocusModal open={createOpen} onOpenChange={setCreateOpen}>
        <FocusModal.Content>
          <div className="flex h-full flex-col overflow-hidden">
            <FocusModal.Header>
              <div className="flex items-center justify-end gap-x-2">
                <FocusModal.Close asChild>
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={createMutation.isPending}
                  >
                    Cancel
                  </Button>
                </FocusModal.Close>
                <Button
                  size="small"
                  onClick={handleCreateSubmit}
                  isLoading={createMutation.isPending}
                  disabled={createMutation.isPending}
                >
                  Save Color
                </Button>
              </div>
            </FocusModal.Header>

            <FocusModal.Body className="flex-1 overflow-auto px-6 py-6">
              <div className="mx-auto flex max-w-2xl flex-col gap-y-6">
                <div className="flex flex-col gap-y-1">
                  <Heading level="h2">Create Filament Color</Heading>
                  <Text
                    size="small"
                    leading="compact"
                    className="text-ui-fg-subtle"
                  >
                    Add a reusable color swatch with English and optional Arabic names, filter family, and hex or texture photo.
                  </Text>
                </div>
                <ColorFormFields
                  form={createForm}
                  errors={createErrors}
                  disabled={createMutation.isPending}
                  isEdit={false}
                  onChange={setCreateForm}
                  onClearError={(field) =>
                    setCreateErrors((prev) => ({ ...prev, [field]: undefined }))
                  }
                />
              </div>
            </FocusModal.Body>
          </div>
        </FocusModal.Content>
      </FocusModal>

      <Drawer
        open={Boolean(editingColor)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingColor(null)
          }
        }}
      >
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>
              Edit Color{editingColor ? `: ${editingColor.name}` : ""}
            </Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="flex-1 overflow-auto p-6">
            <ColorFormFields
              form={editForm}
              errors={editErrors}
              disabled={updateMutation.isPending}
              isEdit
              onChange={setEditForm}
              onClearError={(field) =>
                setEditErrors((prev) => ({ ...prev, [field]: undefined }))
              }
            />
          </Drawer.Body>
          <Drawer.Footer>
            <div className="flex items-center justify-end gap-x-2">
              <Drawer.Close asChild>
                <Button
                  size="small"
                  variant="secondary"
                  disabled={updateMutation.isPending}
                >
                  Cancel
                </Button>
              </Drawer.Close>
              <Button
                size="small"
                onClick={handleEditSubmit}
                isLoading={updateMutation.isPending}
                disabled={updateMutation.isPending}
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

export const config = defineRouteConfig({
  label: "Colors",
  icon: Swatch,
})

export default ColorsPage
