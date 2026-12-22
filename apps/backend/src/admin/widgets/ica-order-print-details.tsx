import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../lib/client"

type SnapshotColor = {
  id: string
  name: string
  name_ar: string | null
  hex: string | null
  swatch_image_url: string | null
  fallback_hex: string | null
}

type SnapshotRegion = {
  region_name: string
  region_name_ar: string | null
  rank: number
  color: SnapshotColor
}

type PrintSnapshot = {
  variant_id: string
  sku: string | null
  combination_name: string
  combination_name_ar: string | null
  regions: SnapshotRegion[]
  fulfillment_mode: "ready_to_ship" | "made_to_order"
  prep_min_days: number | null
  prep_max_days: number | null
  timing_confirmed_on_contact: boolean
  thumbnail: string | null
  unit_price: number | null
  quantity: number
}

type OrderItem = {
  id: string
  title?: string | null
  product_title?: string | null
  variant_title?: string | null
  variant_sku?: string | null
  quantity: number
  unit_price: number
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
}

type OrderWithItems = AdminOrder & {
  items?: OrderItem[]
  shipping_address?: { phone?: string | null } | null
  currency_code: string
}

function readSnapshot(
  metadata: Record<string, unknown> | null | undefined
): PrintSnapshot | null {
  const value = metadata?.ica_print_snapshot
  if (!value || typeof value !== "object") {
    return null
  }
  const snapshot = value as PrintSnapshot
  return typeof snapshot.variant_id === "string" && Array.isArray(snapshot.regions)
    ? snapshot
    : null
}

function formatEgp(amount: number | null | undefined) {
  if (amount === null || amount === undefined) {
    return "-"
  }
  return `${new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)} EGP`
}

function preparationText(snapshot: PrintSnapshot) {
  if (snapshot.timing_confirmed_on_contact) {
    return "Timing will be confirmed when the customer is contacted"
  }
  if (snapshot.fulfillment_mode === "ready_to_ship") {
    return "Ready to ship"
  }
  if (snapshot.prep_min_days !== null && snapshot.prep_max_days !== null) {
    return snapshot.prep_min_days === snapshot.prep_max_days
      ? `Made to order, ${snapshot.prep_min_days} business days`
      : `Made to order, ${snapshot.prep_min_days}–${snapshot.prep_max_days} business days`
  }
  return "Made to order"
}

const Swatch = ({ color }: { color: SnapshotColor }) => {
  if (color.swatch_image_url) {
    return (
      <img
        src={color.swatch_image_url}
        alt=""
        className="inline-block h-4 w-4 rounded-full border border-ui-border-base object-cover align-middle"
      />
    )
  }
  return (
    <span
      className="inline-block h-4 w-4 rounded-full border border-ui-border-base align-middle"
      style={{ backgroundColor: color.hex ?? color.fallback_hex ?? "#e5e7eb" }}
    />
  )
}

const IcaOrderPrintDetailsWidget = ({
  data,
}: DetailWidgetProps<AdminOrder>) => {
  const { data: response, isLoading } = useQuery({
    queryKey: ["ica-order-print-details", data.id],
    queryFn: () =>
      sdk.admin.order.retrieve(data.id, {
        fields:
          "id,currency_code,shipping_address.phone,*items,*items.metadata",
      }),
  })

  const order = response?.order as OrderWithItems | undefined
  const items = order?.items ?? []

  return (
    <Container className="divide-y p-0" data-testid="ica-order-print-details">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Print details</Heading>
        {order?.shipping_address?.phone ? (
          <Text size="small" className="text-ui-fg-subtle">
            Phone / WhatsApp: {order.shipping_address.phone}
          </Text>
        ) : null}
      </div>

      {isLoading ? (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            Loading print details...
          </Text>
        </div>
      ) : (
        items.map((item) => {
          const snapshot = readSnapshot(item.metadata)
          const thumbnail = snapshot?.thumbnail ?? item.thumbnail
          const quantity = item.quantity ?? snapshot?.quantity ?? 0

          return (
            <div
              key={item.id}
              className="grid grid-cols-[64px_1fr] gap-x-4 px-6 py-4"
              data-testid="ica-order-print-line"
            >
              <div className="h-16 w-16 overflow-hidden rounded-md bg-ui-bg-subtle">
                {thumbnail ? (
                  <img
                    src={thumbnail}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="flex flex-col gap-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Text weight="plus">
                    {item.product_title ?? item.title}
                    {snapshot ? ` — ${snapshot.combination_name}` : ""}
                  </Text>
                  <Text size="small">
                    {quantity} × {formatEgp(snapshot?.unit_price ?? item.unit_price)} ={" "}
                    {formatEgp((snapshot?.unit_price ?? item.unit_price) * quantity)}
                  </Text>
                </div>

                {snapshot ? (
                  <>
                    {snapshot.combination_name_ar ? (
                      <Text size="small" className="text-ui-fg-subtle" dir="rtl">
                        {snapshot.combination_name_ar}
                      </Text>
                    ) : null}
                    <Text size="small" className="text-ui-fg-subtle">
                      SKU: {snapshot.sku ?? item.variant_sku ?? "-"}
                    </Text>
                    <ul className="flex flex-col gap-y-1">
                      {[...snapshot.regions]
                        .sort((a, b) => a.rank - b.rank)
                        .map((region, index) => (
                          <li
                            key={`${region.region_name}-${index}`}
                            className="flex items-center gap-x-2 text-sm"
                          >
                            <Swatch color={region.color} />
                            <span>
                              {region.region_name}
                              {region.region_name_ar
                                ? ` (${region.region_name_ar})`
                                : ""}
                              : {region.color.name}
                              {region.color.name_ar
                                ? ` (${region.color.name_ar})`
                                : ""}
                              {region.color.hex ? ` ${region.color.hex}` : ""}
                            </span>
                          </li>
                        ))}
                    </ul>
                    <div>
                      <Badge
                        size="2xsmall"
                        color={
                          snapshot.fulfillment_mode === "ready_to_ship"
                            ? "green"
                            : "blue"
                        }
                      >
                        {preparationText(snapshot)}
                      </Badge>
                    </div>
                  </>
                ) : (
                  <Text size="small" className="text-ui-fg-subtle">
                    {item.variant_title ?? "No saved print configuration"}
                  </Text>
                )}
              </div>
            </div>
          )
        })
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details",
})

export default IcaOrderPrintDetailsWidget
