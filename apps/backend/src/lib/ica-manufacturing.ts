import { randomUUID } from "crypto"
import { MedusaError } from "@medusajs/framework/utils"

export const ICA_STL_MAX_BYTES = 100 * 1024 * 1024

export type ManufacturingFilament = {
  name: string
  color_swatch_id: string | null
  grams: number
  cost_egp: number
}

export type ManufacturingRevisionRecord = {
  id: string
  product_id: string
  variant_id: string | null
  design_version: string
  revision_number: number
  stl_object_key: string
  stl_file_name: string
  stl_size_bytes: number
  print_duration_minutes: number | null
  filaments: ManufacturingFilament[] | Record<string, unknown>
  total_production_cost_egp: number
  notes: string | null
  is_current: boolean
  created_at: Date | string
}

export type RevisionSource = "variant_override" | "product_default"

export function buildStlObjectKey(productId: string): string {
  const safeProductId = productId.replace(/[^a-zA-Z0-9_-]/g, "")
  return `manufacturing/${safeProductId}/${randomUUID()}.stl`
}

export function assertSafeObjectKey(key: string) {
  if (!/^manufacturing\/[a-zA-Z0-9_-]+\/[a-f0-9-]{36}\.stl$/.test(key)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Invalid manufacturing storage key"
    )
  }
}

export function isStlFileName(fileName: string): boolean {
  return /\.stl$/i.test(fileName.trim())
}

export function sanitizeStlFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "design.stl"
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, "_").trim()
  return cleaned || "design.stl"
}

/**
 * Accepts binary STL files (80-byte header, triangle count, 50 bytes per
 * triangle) and ASCII STL files that start with "solid" and contain facets.
 */
export function isValidStlContent(content: Buffer): boolean {
  if (content.length < 15) {
    return false
  }

  if (content.length >= 84) {
    const triangles = content.readUInt32LE(80)
    if (triangles > 0 && 84 + triangles * 50 === content.length) {
      return true
    }
  }

  const head = content.subarray(0, Math.min(content.length, 512)).toString("utf8")
  if (!/^\s*solid\b/i.test(head)) {
    return false
  }
  const text = content.toString("utf8")
  return /\bfacet\s+normal\b/i.test(text) && /\bendsolid\b/i.test(text)
}

export function validateStlUpload(file: {
  originalname: string
  buffer: Buffer
  size: number
}) {
  if (!isStlFileName(file.originalname)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Only .stl files can be uploaded"
    )
  }
  if (file.size <= 0 || file.buffer.length === 0) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The STL file is empty")
  }
  if (file.size > ICA_STL_MAX_BYTES || file.buffer.length > ICA_STL_MAX_BYTES) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The STL file is larger than 100 MB"
    )
  }
  if (!isValidStlContent(file.buffer)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The uploaded file is not a valid STL file"
    )
  }
}

export function sumFilamentCost(filaments: ManufacturingFilament[]): number {
  const total = filaments.reduce((sum, filament) => sum + filament.cost_egp, 0)
  return Math.round(total * 100) / 100
}

export function nextRevisionNumber(
  revisions: Array<Pick<ManufacturingRevisionRecord, "variant_id" | "revision_number">>,
  variantId: string | null
): number {
  const scope = revisions.filter(
    (revision) => (revision.variant_id ?? null) === (variantId ?? null)
  )
  return scope.reduce(
    (max, revision) => Math.max(max, Number(revision.revision_number) || 0),
    0
  ) + 1
}

function timeOf(value: Date | string): number {
  return new Date(value).getTime()
}

/**
 * Picks the revision that applies to a combination: the current variant
 * override when one exists, otherwise the current product default.
 * When `asOf` is given, only revisions created at or before that time count,
 * and the latest of those is used.
 */
export function resolveApplicableRevision(
  revisions: ManufacturingRevisionRecord[],
  variantId: string,
  asOf?: Date | string | null
): { revision: ManufacturingRevisionRecord; source: RevisionSource } | null {
  const cutoff = asOf ? timeOf(asOf) : null
  const eligible = revisions
    .filter((revision) => cutoff === null || timeOf(revision.created_at) <= cutoff)
    .filter((revision) => cutoff !== null || revision.is_current)
    .sort(
      (a, b) =>
        timeOf(b.created_at) - timeOf(a.created_at) ||
        b.revision_number - a.revision_number
    )

  const override = eligible.find((revision) => revision.variant_id === variantId)
  if (override) {
    return { revision: override, source: "variant_override" }
  }

  const productDefault = eligible.find(
    (revision) => (revision.variant_id ?? null) === null
  )
  if (productDefault) {
    return { revision: productDefault, source: "product_default" }
  }

  return null
}

export function toAdminRevision(revision: ManufacturingRevisionRecord) {
  return {
    id: revision.id,
    product_id: revision.product_id,
    variant_id: revision.variant_id ?? null,
    design_version: revision.design_version,
    revision_number: revision.revision_number,
    stl_file_name: revision.stl_file_name,
    stl_size_bytes: revision.stl_size_bytes,
    print_duration_minutes: revision.print_duration_minutes ?? null,
    filaments: Array.isArray(revision.filaments) ? revision.filaments : [],
    total_production_cost_egp: Number(revision.total_production_cost_egp),
    notes: revision.notes ?? null,
    is_current: revision.is_current,
    created_at: revision.created_at,
  }
}
