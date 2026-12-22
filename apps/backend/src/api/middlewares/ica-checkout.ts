import {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  loadCartForReview,
  loadVariantCatalogDetails,
  buildCartReview,
  quotedUnitPrice,
  snapshotForLine,
} from "../../lib/ica-cart-review"
import {
  ICA_COD_PROVIDER_ID,
  ICA_PRINT_SNAPSHOT_KEY,
  ICA_QUOTED_UNIT_PRICE_KEY,
  ICA_SHIPPING_OPTION_NAME,
  toNumber,
} from "../../lib/ica-print-snapshot"
import { updateCartLineMetadataWorkflow } from "../../workflows/ica-catalog/update-line-metadata"
import { recordOrderManufacturingRevisionsWorkflow } from "../../workflows/ica-manufacturing/record-order-manufacturing-revisions"

function sendError(res: MedusaResponse, message: string, status = 400) {
  res.status(status).json({
    type: MedusaError.Types.NOT_ALLOWED,
    message,
  })
}

export async function prepareIcaCartCompletion(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  try {
    const cartId = req.params.id
    const cart = await loadCartForReview(req.scope, cartId)
    if (!cart || cart.completed_at) {
      return next()
    }

    if ((cart.currency_code ?? "").toLowerCase() !== "egp") {
      return sendError(res, "Orders can only be placed in EGP.")
    }

    const shippingCountry = cart.shipping_address?.country_code?.toLowerCase()
    if (shippingCountry !== "eg") {
      return sendError(res, "Orders can only be shipped to Egypt.")
    }

    const billingCountry = cart.billing_address?.country_code?.toLowerCase()
    if (billingCountry && billingCountry !== "eg") {
      return sendError(res, "Billing addresses must be in Egypt.")
    }

    if (!cart.shipping_address?.phone?.trim()) {
      return sendError(
        res,
        "A phone or WhatsApp number is required so we can contact you about your order."
      )
    }

    const shippingMethods = cart.shipping_methods ?? []
    if (
      shippingMethods.length !== 1 ||
      shippingMethods[0]?.name !== ICA_SHIPPING_OPTION_NAME
    ) {
      return sendError(
        res,
        `Select the shipping option "${ICA_SHIPPING_OPTION_NAME}".`
      )
    }

    const sessions = cart.payment_collection?.payment_sessions ?? []
    const activeSessions = sessions.filter(
      (session) => session.status !== "canceled" && session.status !== "error"
    )
    if (
      !activeSessions.length ||
      activeSessions.some(
        (session) => !session.provider_id?.startsWith(ICA_COD_PROVIDER_ID)
      )
    ) {
      return sendError(res, "Cash on Delivery is the only available payment method.")
    }

    const items = cart.items ?? []
    const details = await loadVariantCatalogDetails(
      req.scope,
      items.map((item) => item.variant_id ?? "").filter(Boolean),
      cart.sales_channel_id,
      cart.region_id
    )
    const review = buildCartReview(cart, details)

    const changedPrices = review.lines.filter((line) =>
      line.issues.includes("price_changed")
    )
    if (changedPrices.length) {
      const names = changedPrices
        .map((line) => line.combination_name ?? line.product_title ?? "item")
        .join(", ")
      return sendError(
        res,
        `The price changed for: ${names}. Review the updated price in your cart before placing the order.`
      )
    }

    const updates = items.flatMap((item) => {
      if (!item.variant_id) {
        return []
      }
      const variantDetails = details.get(item.variant_id)
      const metadata = { ...(item.metadata ?? {}) }
      delete metadata[ICA_PRINT_SNAPSHOT_KEY]

      if (variantDetails) {
        metadata[ICA_PRINT_SNAPSHOT_KEY] = snapshotForLine(variantDetails, item)
      }

      return [{ id: item.id, metadata }]
    })

    if (updates.length) {
      await updateCartLineMetadataWorkflow(req.scope).run({
        input: { updates },
      })
    }

    return next()
  } catch (error) {
    return next(error)
  }
}

/**
 * Records the manufacturing revision that applies to each order line before
 * the checkout response is sent. The order.placed subscriber fills any links
 * that are still missing.
 */
export function recordIcaOrderManufacturingRevisions(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const originalJson = res.json.bind(res)
  let handled = false

  res.json = ((body: unknown) => {
    const result = body as
      | { type?: string; order?: { id?: string } }
      | undefined
    const orderId =
      result?.type === "order" ? result.order?.id : undefined

    if (handled || res.statusCode >= 400 || !orderId) {
      return originalJson(body)
    }
    handled = true

    recordOrderManufacturingRevisionsWorkflow(req.scope)
      .run({ input: { order_id: orderId, use_order_time: true } })
      .catch((error) => {
        const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER) as {
          error: (message: string) => void
        }
        logger.error(
          `Could not save manufacturing revisions for order ${orderId}: ${
            error instanceof Error ? error.message : String(error)
          }`
        )
      })
      .finally(() => {
        originalJson(body)
      })
    return res
  }) as typeof res.json

  next()
}

function withoutReservedClientValues(
  metadata: unknown
): Record<string, unknown> | undefined {
  if (!metadata || typeof metadata !== "object") {
    return metadata as undefined
  }
  const copy = { ...(metadata as Record<string, unknown>) }
  delete copy[ICA_PRINT_SNAPSHOT_KEY]
  delete copy[ICA_QUOTED_UNIT_PRICE_KEY]
  return copy
}

export function stripClientIcaMetadata(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
) {
  const body = req.body as { metadata?: unknown } | undefined
  if (body && body.metadata && typeof body.metadata === "object") {
    body.metadata = withoutReservedClientValues(body.metadata)
  }
  next()
}

async function recordQuotedPrices(
  req: MedusaRequest,
  previousQuotes: Map<string, number>
) {
  const cart = await loadCartForReview(req.scope, req.params.id)
  if (!cart || cart.completed_at) {
    return
  }

  const updates = (cart.items ?? []).flatMap((item) => {
    const metadata = { ...(item.metadata ?? {}) }
    let changed = false

    if (ICA_PRINT_SNAPSHOT_KEY in metadata) {
      delete metadata[ICA_PRINT_SNAPSHOT_KEY]
      changed = true
    }

    const previousQuote = previousQuotes.get(item.id)
    if (previousQuote !== undefined && quotedUnitPrice(metadata) !== previousQuote) {
      metadata[ICA_QUOTED_UNIT_PRICE_KEY] = previousQuote
      changed = true
    }

    if (quotedUnitPrice(metadata) === null) {
      const price = toNumber(item.unit_price)
      if (price !== null) {
        metadata[ICA_QUOTED_UNIT_PRICE_KEY] = price
        changed = true
      }
    }

    return changed ? [{ id: item.id, metadata }] : []
  })

  if (updates.length) {
    await updateCartLineMetadataWorkflow(req.scope).run({ input: { updates } })
  }
}

/**
 * Records the price the customer saw when a line was added, before the
 * response is sent, so later price changes can be detected.
 */
export async function recordIcaQuotedPrices(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const originalJson = res.json.bind(res)
  let handled = false
  const previousQuotes = new Map<string, number>()

  if (req.params.line_id) {
    const before = await loadCartForReview(req.scope, req.params.id).catch(
      () => null
    )
    for (const item of before?.items ?? []) {
      const quote = quotedUnitPrice(item.metadata)
      if (quote !== null) {
        previousQuotes.set(item.id, quote)
      }
    }
  }

  res.json = ((body: unknown) => {
    if (handled || res.statusCode >= 400) {
      return originalJson(body)
    }
    handled = true
    recordQuotedPrices(req, previousQuotes)
      .catch((error) => {
        const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER) as {
          error: (message: string) => void
        }
        logger.error(
          `Could not record ICA quoted prices: ${
            error instanceof Error ? error.message : String(error)
          }`
        )
      })
      .finally(() => {
        originalJson(body)
      })
    return res
  }) as typeof res.json

  next()
}
