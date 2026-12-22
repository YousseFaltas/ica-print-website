import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../lib/client"
import { getErrorMessage } from "../lib/ica-catalog-types"
import {
  OrderManufacturingLine,
  OrderManufacturingResponse,
  downloadManufacturingFile,
  formatDuration,
  formatEgpAmount,
} from "../lib/ica-manufacturing"

const LineManufacturing = ({
  orderId,
  line,
}: {
  orderId: string
  line: OrderManufacturingLine
}) => {
  const revision = line.revision

  const download = async () => {
    if (!revision) {
      return
    }
    try {
      await downloadManufacturingFile(
        `/admin/ica-manufacturing/orders/${orderId}/lines/${line.line_item_id}/download`,
        revision.stl_file_name
      )
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not download the STL file"))
    }
  }

  return (
    <div
      className="flex flex-col gap-y-2 px-6 py-4"
      data-testid="ica-order-manufacturing-line"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text weight="plus">
          {line.product_title}
          {line.combination_name ? ` — ${line.combination_name}` : ""}
        </Text>
        <Text size="small">Quantity: {line.quantity}</Text>
      </div>

      {line.regions.length > 0 && (
        <ul className="flex flex-col gap-y-1">
          {[...line.regions]
            .sort((a, b) => a.rank - b.rank)
            .map((region, index) => (
              <li
                key={`${region.region_name}-${index}`}
                className="flex items-center gap-x-2 text-sm"
              >
                <span
                  className="inline-block h-4 w-4 rounded-full border border-ui-border-base align-middle"
                  style={{
                    backgroundColor:
                      region.color.hex ?? region.color.fallback_hex ?? "#e5e7eb",
                  }}
                />
                <span>
                  {region.region_name}: {region.color.name}
                </span>
              </li>
            ))}
        </ul>
      )}

      {revision ? (
        <div className="flex flex-col gap-y-2 rounded-md bg-ui-bg-subtle p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-x-2">
              <Text size="small" weight="plus">
                Design {revision.design_version} · revision{" "}
                {revision.revision_number}
              </Text>
              <Badge size="2xsmall" color="grey">
                {line.revision_source === "variant_override"
                  ? "Combination override"
                  : "Product default"}
              </Badge>
            </div>
            <Button size="small" variant="secondary" onClick={download}>
              Download STL
            </Button>
          </div>
          <Text size="small" className="text-ui-fg-subtle">
            {revision.stl_file_name} · Print duration:{" "}
            {formatDuration(revision.print_duration_minutes)} · Production
            cost: {formatEgpAmount(revision.total_production_cost_egp)}
          </Text>
          {revision.filaments.length > 0 && (
            <Text size="small" className="text-ui-fg-subtle">
              Filaments:{" "}
              {revision.filaments
                .map(
                  (filament) =>
                    `${filament.name} ${filament.grams} g (${formatEgpAmount(
                      filament.cost_egp
                    )})`
                )
                .join(", ")}
            </Text>
          )}
          {revision.notes && (
            <Text size="small" className="text-ui-fg-subtle">
              Notes: {revision.notes}
            </Text>
          )}
        </div>
      ) : (
        <Text size="small" className="text-ui-fg-subtle">
          No manufacturing revision was saved for this line.
        </Text>
      )}
    </div>
  )
}

const IcaOrderManufacturingWidget = ({
  data,
}: DetailWidgetProps<AdminOrder>) => {
  const { data: response, isLoading } = useQuery<OrderManufacturingResponse>({
    queryKey: ["ica-order-manufacturing", data.id],
    queryFn: () =>
      sdk.client.fetch<OrderManufacturingResponse>(
        `/admin/ica-manufacturing/orders/${data.id}`
      ),
  })

  const lines = (response?.lines ?? []).filter(
    (line) => line.combination_name || line.revision
  )

  if (!isLoading && !lines.length) {
    return null
  }

  return (
    <Container className="divide-y p-0" data-testid="ica-order-manufacturing">
      <div className="px-6 py-4">
        <Heading level="h2">Manufacturing files</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Design revision saved for each line when the order was placed.
        </Text>
      </div>
      {isLoading ? (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            Loading manufacturing files...
          </Text>
        </div>
      ) : (
        lines.map((line) => (
          <LineManufacturing key={line.line_item_id} orderId={data.id} line={line} />
        ))
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details",
})

export default IcaOrderManufacturingWidget
