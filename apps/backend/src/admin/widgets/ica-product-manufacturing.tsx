import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import {
  Badge,
  Button,
  Container,
  Heading,
  IconButton,
  Input,
  Label,
  Select,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { Trash } from "@medusajs/icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { sdk } from "../lib/client"
import { AdminColorSwatch, getErrorMessage } from "../lib/ica-catalog-types"
import {
  AdminManufacturingRevision,
  ProductManufacturingResponse,
  downloadManufacturingFile,
  formatDuration,
  formatEgpAmount,
} from "../lib/ica-manufacturing"

type FilamentRow = {
  name: string
  color_swatch_id: string
  grams: string
  cost_egp: string
}

type FormState = {
  design_version: string
  print_duration_minutes: string
  total_production_cost_egp: string
  notes: string
  filaments: FilamentRow[]
}

const PRODUCT_DEFAULT = "__product_default__"

const emptyFilament = (): FilamentRow => ({
  name: "",
  color_swatch_id: "",
  grams: "",
  cost_egp: "",
})

function formFromRevision(revision: AdminManufacturingRevision | null): FormState {
  if (!revision) {
    return {
      design_version: "",
      print_duration_minutes: "",
      total_production_cost_egp: "",
      notes: "",
      filaments: [emptyFilament()],
    }
  }
  return {
    design_version: revision.design_version,
    print_duration_minutes:
      revision.print_duration_minutes === null
        ? ""
        : String(revision.print_duration_minutes),
    total_production_cost_egp: String(revision.total_production_cost_egp),
    notes: revision.notes ?? "",
    filaments: revision.filaments.length
      ? revision.filaments.map((filament) => ({
          name: filament.name,
          color_swatch_id: filament.color_swatch_id ?? "",
          grams: String(filament.grams),
          cost_egp: String(filament.cost_egp),
        }))
      : [emptyFilament()],
  }
}

const RevisionHistory = ({
  revisions,
  onDownload,
}: {
  revisions: AdminManufacturingRevision[]
  onDownload: (revision: AdminManufacturingRevision) => void
}) => {
  if (!revisions.length) {
    return (
      <Text size="small" className="text-ui-fg-subtle">
        No revisions yet.
      </Text>
    )
  }

  return (
    <div className="flex flex-col divide-y">
      {revisions.map((revision) => (
        <div
          key={revision.id}
          className="flex flex-wrap items-center justify-between gap-2 py-2"
          data-testid="ica-manufacturing-revision"
        >
          <div className="flex flex-col">
            <div className="flex items-center gap-x-2">
              <Text size="small" weight="plus">
                {revision.design_version} · revision {revision.revision_number}
              </Text>
              {revision.is_current && (
                <Badge size="2xsmall" color="green">
                  Current
                </Badge>
              )}
            </div>
            <Text size="small" className="text-ui-fg-subtle">
              {revision.stl_file_name} · {formatDuration(revision.print_duration_minutes)} ·{" "}
              {formatEgpAmount(revision.total_production_cost_egp)} ·{" "}
              {new Date(revision.created_at).toLocaleString()}
            </Text>
          </div>
          <Button
            size="small"
            variant="secondary"
            onClick={() => onDownload(revision)}
          >
            Download STL
          </Button>
        </div>
      ))}
    </div>
  )
}

const IcaProductManufacturingWidget = ({
  data: product,
}: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const [scope, setScope] = useState(PRODUCT_DEFAULT)
  const [file, setFile] = useState<File | null>(null)
  const [formOverride, setFormOverride] = useState<FormState | null>(null)

  const { data, isLoading } = useQuery<ProductManufacturingResponse>({
    queryKey: ["ica-manufacturing", product.id],
    queryFn: () =>
      sdk.client.fetch<ProductManufacturingResponse>(
        `/admin/ica-manufacturing/products/${product.id}`
      ),
  })

  const { data: colorsData } = useQuery<{ colors: AdminColorSwatch[] }>({
    queryKey: ["ica-colors", true, "all"],
    queryFn: () =>
      sdk.client.fetch<{ colors: AdminColorSwatch[] }>(
        "/admin/ica-catalog/colors?include_archived=true"
      ),
  })

  const combination =
    scope === PRODUCT_DEFAULT
      ? null
      : data?.combinations.find((entry) => entry.variant_id === scope) ?? null

  const current =
    scope === PRODUCT_DEFAULT
      ? data?.product_default.current ?? null
      : combination?.current ?? null
  const history =
    scope === PRODUCT_DEFAULT
      ? data?.product_default.revisions ?? []
      : combination?.revisions ?? []

  const form = formOverride ?? formFromRevision(current)
  const setForm = (next: FormState) => setFormOverride(next)

  const filamentTotal = useMemo(
    () =>
      form.filaments.reduce(
        (sum, filament) => sum + (Number(filament.cost_egp) || 0),
        0
      ),
    [form.filaments]
  )

  const changeScope = (value: string) => {
    setScope(value)
    setFormOverride(null)
    setFile(null)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new Error("Choose an STL file for the new revision")
      }
      const body = new FormData()
      body.append("file", file)
      body.append("design_version", form.design_version)
      if (scope !== PRODUCT_DEFAULT) {
        body.append("variant_id", scope)
      }
      if (form.print_duration_minutes.trim()) {
        body.append("print_duration_minutes", form.print_duration_minutes)
      }
      if (form.total_production_cost_egp.trim()) {
        body.append(
          "total_production_cost_egp",
          form.total_production_cost_egp
        )
      }
      if (form.notes.trim()) {
        body.append("notes", form.notes)
      }
      body.append(
        "filaments",
        JSON.stringify(
          form.filaments
            .filter((filament) => filament.name.trim())
            .map((filament) => ({
              name: filament.name.trim(),
              color_swatch_id: filament.color_swatch_id || null,
              grams: Number(filament.grams) || 0,
              cost_egp: Number(filament.cost_egp) || 0,
            }))
        )
      )

      return sdk.client.fetch(
        `/admin/ica-manufacturing/products/${product.id}/revisions`,
        {
          method: "POST",
          headers: { "content-type": null },
          body,
        }
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["ica-manufacturing", product.id],
      })
      setFormOverride(null)
      setFile(null)
      toast.success("Manufacturing revision saved")
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Could not save the revision"))
    },
  })

  const download = async (revision: AdminManufacturingRevision) => {
    try {
      await downloadManufacturingFile(
        `/admin/ica-manufacturing/revisions/${revision.id}/download`,
        revision.stl_file_name
      )
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not download the STL file"))
    }
  }

  const updateFilament = (index: number, patch: Partial<FilamentRow>) => {
    setForm({
      ...form,
      filaments: form.filaments.map((filament, position) =>
        position === index ? { ...filament, ...patch } : filament
      ),
    })
  }

  return (
    <Container className="divide-y p-0" data-testid="ica-product-manufacturing">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h2">Manufacturing</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Private production details and STL files. These are visible only in
            Admin.
          </Text>
        </div>
      </div>

      <div className="flex flex-col gap-y-4 px-6 py-4">
        <div className="flex flex-col gap-y-2">
          <Label size="small" weight="plus">
            Applies to
          </Label>
          <Select value={scope} onValueChange={changeScope}>
            <Select.Trigger data-testid="ica-manufacturing-scope">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value={PRODUCT_DEFAULT}>
                Product default
              </Select.Item>
              {(data?.combinations ?? []).map((entry) => (
                <Select.Item key={entry.variant_id} value={entry.variant_id}>
                  Override: {entry.combination_name}
                  {entry.sku ? ` (${entry.sku})` : ""}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
          {scope !== PRODUCT_DEFAULT && !combination?.current && (
            <Text size="small" className="text-ui-fg-subtle">
              This combination uses the product default until an override is
              saved.
            </Text>
          )}
        </div>

        {isLoading ? (
          <Text size="small" className="text-ui-fg-subtle">
            Loading manufacturing details...
          </Text>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-y-2">
                <Label size="small" weight="plus">
                  Design version
                </Label>
                <Input
                  value={form.design_version}
                  placeholder="v1"
                  onChange={(event) =>
                    setForm({ ...form, design_version: event.target.value })
                  }
                  data-testid="ica-manufacturing-design-version"
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label size="small" weight="plus">
                  Print duration (minutes)
                </Label>
                <Input
                  type="number"
                  min={0}
                  value={form.print_duration_minutes}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      print_duration_minutes: event.target.value,
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-y-2 md:col-span-2">
                <Label size="small" weight="plus">
                  STL file
                </Label>
                <input
                  type="file"
                  accept=".stl"
                  onChange={(event) =>
                    setFile(event.target.files?.[0] ?? null)
                  }
                  data-testid="ica-manufacturing-file"
                  className="text-ui-fg-subtle txt-compact-small"
                />
                {current && !file && (
                  <Text size="small" className="text-ui-fg-subtle">
                    Current file: {current.stl_file_name}. Upload the STL file
                    for the new revision.
                  </Text>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-y-2">
              <div className="flex items-center justify-between">
                <Label size="small" weight="plus">
                  Filaments
                </Label>
                <Button
                  size="small"
                  variant="secondary"
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      filaments: [...form.filaments, emptyFilament()],
                    })
                  }
                >
                  Add filament
                </Button>
              </div>
              {form.filaments.map((filament, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 items-end gap-2 md:grid-cols-[2fr_2fr_1fr_1fr_auto]"
                >
                  <Input
                    placeholder="Filament name"
                    value={filament.name}
                    onChange={(event) =>
                      updateFilament(index, { name: event.target.value })
                    }
                  />
                  <Select
                    value={filament.color_swatch_id || "__none__"}
                    onValueChange={(value) =>
                      updateFilament(index, {
                        color_swatch_id: value === "__none__" ? "" : value,
                      })
                    }
                  >
                    <Select.Trigger>
                      <Select.Value placeholder="Color" />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="__none__">No color</Select.Item>
                      {(colorsData?.colors ?? []).map((color) => (
                        <Select.Item key={color.id} value={color.id}>
                          {color.name}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                  <Input
                    type="number"
                    min={0}
                    placeholder="Grams"
                    value={filament.grams}
                    onChange={(event) =>
                      updateFilament(index, { grams: event.target.value })
                    }
                  />
                  <Input
                    type="number"
                    min={0}
                    placeholder="Cost EGP"
                    value={filament.cost_egp}
                    onChange={(event) =>
                      updateFilament(index, { cost_egp: event.target.value })
                    }
                  />
                  <IconButton
                    type="button"
                    variant="transparent"
                    onClick={() =>
                      setForm({
                        ...form,
                        filaments: form.filaments.filter(
                          (_, position) => position !== index
                        ),
                      })
                    }
                  >
                    <Trash />
                  </IconButton>
                </div>
              ))}
              <Text size="small" className="text-ui-fg-subtle">
                Filament cost total: {formatEgpAmount(filamentTotal)}
              </Text>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-y-2">
                <Label size="small" weight="plus">
                  Total production cost (EGP)
                </Label>
                <Input
                  type="number"
                  min={0}
                  value={form.total_production_cost_egp}
                  placeholder={String(filamentTotal)}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      total_production_cost_egp: event.target.value,
                    })
                  }
                />
                <Text size="small" className="text-ui-fg-subtle">
                  Leave empty to use the filament cost total.
                </Text>
              </div>
              <div className="flex flex-col gap-y-2">
                <Label size="small" weight="plus">
                  Notes
                </Label>
                <Textarea
                  value={form.notes}
                  onChange={(event) =>
                    setForm({ ...form, notes: event.target.value })
                  }
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                size="small"
                onClick={() => saveMutation.mutate()}
                isLoading={saveMutation.isPending}
                disabled={!form.design_version.trim() || !file}
                data-testid="ica-manufacturing-save"
              >
                Save new revision
              </Button>
            </div>
          </>
        )}
      </div>

      <div className="px-6 py-4">
        <Heading level="h3" className="mb-2">
          Revision history
        </Heading>
        <RevisionHistory revisions={history} onDownload={download} />
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details",
})

export default IcaProductManufacturingWidget
