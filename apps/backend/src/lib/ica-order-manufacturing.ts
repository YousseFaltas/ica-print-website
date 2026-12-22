import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ICA_MANUFACTURING_MODULE } from "../modules/ica-manufacturing"
import IcaManufacturingModuleService from "../modules/ica-manufacturing/service"
import { ICA_CATALOG_MODULE } from "../modules/ica-catalog"
import IcaCatalogModuleService from "../modules/ica-catalog/service"
import {
  ManufacturingRevisionRecord,
  resolveApplicableRevision,
} from "./ica-manufacturing"
import { readIcaPrintSnapshot } from "./ica-print-snapshot"

type OrderLine = {
  id: string
  variant_id?: string | null
  product_id?: string | null
  product_title?: string | null
  title?: string | null
  variant_sku?: string | null
  quantity?: number | null
  detail?: { quantity?: number | null } | null
  metadata?: Record<string, unknown> | null
}

type OrderRow = {
  id: string
  created_at: Date | string
  items?: OrderLine[] | null
}

export async function loadOrderWithLines(
  container: MedusaContainer,
  orderId: string
): Promise<OrderRow | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "created_at",
      "items.id",
      "items.variant_id",
      "items.product_id",
      "items.product_title",
      "items.title",
      "items.variant_sku",
      "items.quantity",
      "items.detail.quantity",
      "items.metadata",
    ],
    filters: { id: orderId },
  })
  return (data[0] as unknown as OrderRow | undefined) ?? null
}

async function icaVariantIds(
  container: MedusaContainer,
  variantIds: string[]
) {
  if (!variantIds.length) {
    return new Set<string>()
  }
  const catalog = container.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)
  const configs = await catalog.listIcaVariantPrintConfigs({
    variant_id: variantIds,
  })
  return new Set(
    (configs as Array<{ variant_id: string }>).map((config) => config.variant_id)
  )
}

/**
 * Saves the design revision that applies to each ICA order line that does not
 * have one yet. Existing links are never changed.
 *
 * `useOrderTime` selects revisions that existed when the order was created,
 * which is used for orders placed before manufacturing records were linked.
 */
export async function recordOrderManufacturingRevisions(
  container: MedusaContainer,
  orderId: string,
  options: { useOrderTime?: boolean } = {}
) {
  const order = await loadOrderWithLines(container, orderId)
  if (!order) {
    return []
  }

  const service = container.resolve<IcaManufacturingModuleService>(
    ICA_MANUFACTURING_MODULE
  )
  const existingLinks = await service.listIcaOrderManufacturingRevisions({
    order_id: orderId,
  })
  const linkedLines = new Set(
    (existingLinks as Array<{ order_line_item_id: string }>).map(
      (link) => link.order_line_item_id
    )
  )

  const lines = (order.items ?? []).filter(
    (item) => item.variant_id && item.product_id && !linkedLines.has(item.id)
  )
  const icaVariants = await icaVariantIds(
    container,
    lines.map((item) => item.variant_id as string)
  )
  const icaLines = lines.filter((item) =>
    icaVariants.has(item.variant_id as string)
  )
  if (!icaLines.length) {
    return []
  }

  const productIds = Array.from(
    new Set(icaLines.map((item) => item.product_id as string))
  )
  const revisions = (await service.listIcaManufacturingRevisions({
    product_id: productIds,
  })) as unknown as ManufacturingRevisionRecord[]

  const links = icaLines.flatMap((item) => {
    const applicable = resolveApplicableRevision(
      revisions.filter((revision) => revision.product_id === item.product_id),
      item.variant_id as string,
      options.useOrderTime ? order.created_at : null
    )
    if (!applicable) {
      return []
    }
    return [
      {
        order_id: order.id,
        order_line_item_id: item.id,
        variant_id: item.variant_id as string,
        revision_id: applicable.revision.id,
        source: applicable.source,
      },
    ]
  })

  if (!links.length) {
    return []
  }

  const created: Array<{ id: string }> = []
  for (const link of links) {
    try {
      const [row] = (await service.createIcaOrderManufacturingRevisions([
        link,
      ])) as unknown as Array<{ id: string }>
      if (row) {
        created.push(row)
      }
    } catch (error) {
      // Checkout completion and the order.placed subscriber can record the
      // same line at the same time. The unique line index keeps one link.
      const existing = await service.listIcaOrderManufacturingRevisions({
        order_line_item_id: link.order_line_item_id,
      })
      if (!existing.length) {
        throw error
      }
    }
  }

  return created
}

export async function getOrderManufacturingDetails(
  container: MedusaContainer,
  orderId: string
) {
  const order = await loadOrderWithLines(container, orderId)
  if (!order) {
    return null
  }

  const service = container.resolve<IcaManufacturingModuleService>(
    ICA_MANUFACTURING_MODULE
  )
  const links = (await service.listIcaOrderManufacturingRevisions({
    order_id: orderId,
  })) as Array<{
    order_line_item_id: string
    revision_id: string
    source: string
  }>
  const revisionIds = links.map((link) => link.revision_id)
  const revisions = revisionIds.length
    ? ((await service.listIcaManufacturingRevisions({
        id: revisionIds,
      })) as unknown as ManufacturingRevisionRecord[])
    : []

  const lines = (order.items ?? []).map((item) => {
    const link = links.find((entry) => entry.order_line_item_id === item.id)
    const revision = link
      ? revisions.find((entry) => entry.id === link.revision_id) ?? null
      : null
    const snapshot = readIcaPrintSnapshot(item.metadata)

    return {
      line_item_id: item.id,
      variant_id: item.variant_id ?? null,
      product_id: item.product_id ?? null,
      product_title: item.product_title ?? item.title ?? null,
      sku: snapshot?.sku ?? item.variant_sku ?? null,
      quantity: Number(item.quantity ?? item.detail?.quantity ?? 1),
      combination_name: snapshot?.combination_name ?? null,
      combination_name_ar: snapshot?.combination_name_ar ?? null,
      regions: snapshot?.regions ?? [],
      revision_source: link?.source ?? null,
      revision,
    }
  })

  return { order_id: order.id, lines }
}
