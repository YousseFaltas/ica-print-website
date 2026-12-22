import { sdk } from "./client"

export type ManufacturingFilament = {
  name: string
  color_swatch_id: string | null
  grams: number
  cost_egp: number
}

export type AdminManufacturingRevision = {
  id: string
  product_id: string
  variant_id: string | null
  design_version: string
  revision_number: number
  stl_file_name: string
  stl_size_bytes: number
  print_duration_minutes: number | null
  filaments: ManufacturingFilament[]
  total_production_cost_egp: number
  notes: string | null
  is_current: boolean
  created_at: string
}

export type ProductManufacturingResponse = {
  product_id: string
  product_default: {
    current: AdminManufacturingRevision | null
    revisions: AdminManufacturingRevision[]
  }
  combinations: Array<{
    variant_id: string
    combination_name: string
    sku: string | null
    current: AdminManufacturingRevision | null
    revisions: AdminManufacturingRevision[]
  }>
}

export type OrderManufacturingLine = {
  line_item_id: string
  variant_id: string | null
  product_id: string | null
  product_title: string | null
  sku: string | null
  quantity: number
  combination_name: string | null
  combination_name_ar: string | null
  regions: Array<{
    region_name: string
    region_name_ar: string | null
    rank: number
    color: {
      id: string
      name: string
      name_ar: string | null
      hex: string | null
      fallback_hex: string | null
    }
  }>
  revision_source: "variant_override" | "product_default" | null
  revision: AdminManufacturingRevision | null
}

export type OrderManufacturingResponse = {
  order_id: string
  lines: OrderManufacturingLine[]
}

export function formatEgpAmount(amount: number | null | undefined) {
  if (amount === null || amount === undefined) {
    return "-"
  }
  return `${new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)} EGP`
}

export function formatDuration(minutes: number | null | undefined) {
  if (minutes === null || minutes === undefined) {
    return "-"
  }
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  if (!hours) {
    return `${rest} min`
  }
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Downloads an STL through an authenticated Admin endpoint. R2 storage
 * returns a short-lived signed URL; local storage streams the file.
 */
export async function downloadManufacturingFile(
  path: string,
  fallbackName: string
) {
  const response = (await sdk.client.fetch<Response>(path, {
    method: "GET",
    headers: { accept: "*/*" },
  })) as unknown as Response

  const contentType = response.headers.get("content-type") ?? ""
  if (contentType.includes("application/json")) {
    const body = (await response.json()) as { url: string }
    const anchor = document.createElement("a")
    anchor.href = body.url
    anchor.rel = "noopener"
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    return
  }

  const blob = await response.blob()
  saveBlob(blob, fallbackName)
}
