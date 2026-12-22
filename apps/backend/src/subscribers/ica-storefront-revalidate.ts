import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const ICA_CATALOG_UPDATED_EVENT = "ica-catalog.updated"

const REQUEST_TIMEOUT_MS = 5000

export default async function icaStorefrontRevalidateHandler({
  event,
  container,
}: SubscriberArgs<Record<string, unknown>>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const storefrontUrl = process.env.STOREFRONT_URL?.replace(/\/+$/, "")
  const secret = process.env.REVALIDATE_SECRET

  if (!storefrontUrl || !secret) {
    logger.warn(
      `Storefront revalidation skipped for ${event.name}: STOREFRONT_URL or REVALIDATE_SECRET is not set`
    )
    return
  }

  try {
    const response = await fetch(`${storefrontUrl}/api/revalidate`, {
      method: "POST",
      headers: {
        "x-revalidate-secret": secret,
        "content-type": "application/json",
      },
      body: JSON.stringify({ event: event.name }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })

    if (!response.ok) {
      logger.error(
        `Storefront revalidation for ${event.name} failed with status ${response.status}`
      )
    }
  } catch (error) {
    logger.error(
      `Storefront revalidation for ${event.name} failed: ${
        error instanceof Error ? error.message : String(error)
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: [
    "product.created",
    "product.updated",
    "product.deleted",
    "product-variant.created",
    "product-variant.updated",
    "product-variant.deleted",
    "product-option.created",
    "product-option.updated",
    "product-option.deleted",
    "product-option-value.updated",
    "product-option-value.deleted",
    "product-category.created",
    "product-category.updated",
    "product-category.deleted",
    "product-collection.created",
    "product-collection.updated",
    "product-collection.deleted",
    "inventory-item.created",
    "inventory-item.updated",
    "inventory-item.deleted",
    "inventory-level.created",
    "inventory-level.updated",
    "inventory-level.deleted",
    "reservation-item.created",
    "reservation-item.updated",
    "reservation-item.deleted",
    "translation.created",
    "translation.updated",
    "translation.deleted",
    "price-list.created",
    "price-list.updated",
    "price-list.deleted",
    "price-list.prices_added",
    "price-list.prices_updated",
    "price-list.prices_removed",
    ICA_CATALOG_UPDATED_EVENT,
  ],
}
