import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  QueryContext,
} from "@medusajs/framework/utils"
import { ICA_CATALOG_MODULE } from "../../../../modules/ica-catalog"
import IcaCatalogModuleService from "../../../../modules/ica-catalog/service"
import {
  ColorSwatchRecord,
  ProductPrintSpecRecord,
  toPublicVariantPrintConfig,
  VariantPrintConfigRecord,
} from "../../../../lib/ica-catalog-rules"
import { getAvailableStockByVariantId } from "../../../../lib/ica-inventory"
import {
  listCatalogProducts,
  ListingCategory,
  ListingCombination,
  ListingProduct,
} from "../../../../lib/ica-catalog-listing"
import { ListIcaCatalogProductsQuery } from "./validators"

type ProductRow = {
  id: string
  title: string
  handle?: string | null
  description?: string | null
  thumbnail?: string | null
  created_at: string | Date
  collection_id?: string | null
  sales_channels?: Array<{ id: string }> | null
  categories?: Array<{
    id: string
    name: string
    handle: string
    parent_category_id?: string | null
  }> | null
  variants?: Array<{
    id: string
    calculated_price?: { calculated_amount?: number | string | null } | null
  }> | null
}

type CategoryRow = {
  id: string
  name: string
  handle: string
  parent_category_id?: string | null
  is_active?: boolean | null
  is_internal?: boolean | null
}

function toAmount(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null
  }
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

export async function GET(
  req: MedusaRequest<unknown, ListIcaCatalogProductsQuery>,
  res: MedusaResponse
) {
  const params = (req.validatedQuery ?? {}) as ListIcaCatalogProductsQuery
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const icaCatalogService =
    req.scope.resolve<IcaCatalogModuleService>(ICA_CATALOG_MODULE)

  const salesChannelIds: string[] =
    (
      req as MedusaRequest & {
        publishable_key_context?: { sales_channel_ids?: string[] }
      }
    ).publishable_key_context?.sales_channel_ids ?? []

  const specs = (await icaCatalogService.listIcaProductPrintSpecs(
    {},
    { take: null }
  )) as unknown as ProductPrintSpecRecord[]

  const specByProductId = new Map(specs.map((spec) => [spec.product_id, spec]))
  const productIds = Array.from(specByProductId.keys()).filter(
    (id) => !params.id?.length || params.id.includes(id)
  )

  const { data: categoryRows } = await query.graph({
    entity: "product_category",
    fields: [
      "id",
      "name",
      "handle",
      "parent_category_id",
      "is_active",
      "is_internal",
    ],
    pagination: { take: 1000, skip: 0 },
  }, { locale: req.locale })

  const allCategories: ListingCategory[] = (categoryRows as CategoryRow[])
    .filter((category) => category.is_active !== false && !category.is_internal)
    .map((category) => ({
      id: category.id,
      name: category.name,
      handle: category.handle,
      parent_category_id: category.parent_category_id ?? null,
    }))

  let products: ListingProduct[] = []

  if (productIds.length) {
    const { data: productRows } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "title",
        "handle",
        "description",
        "thumbnail",
        "created_at",
        "collection_id",
        "status",
        "sales_channels.id",
        "categories.id",
        "categories.name",
        "categories.handle",
        "categories.parent_category_id",
        "variants.id",
        "variants.calculated_price.calculated_amount",
      ],
      filters: {
        id: productIds,
        status: "published",
        ...(salesChannelIds.length
          ? { sales_channels: { id: salesChannelIds } }
          : {}),
      },
      context: {
        variants: {
          calculated_price: QueryContext({ currency_code: "egp" }),
        },
      },
      pagination: { take: productIds.length, skip: 0 },
    }, { locale: req.locale })

    const visibleProducts = (productRows as unknown as ProductRow[]).filter(
      (product) =>
        !salesChannelIds.length ||
        (product.sales_channels ?? []).some((channel) =>
          salesChannelIds.includes(channel.id)
        )
    )

    const visibleIds = visibleProducts.map((product) => product.id)

    const variantConfigs = visibleIds.length
      ? ((await icaCatalogService.listIcaVariantPrintConfigs(
          { product_id: visibleIds },
          {
            take: null,
            relations: ["region_assignments", "region_assignments.color_swatch"],
          }
        )) as unknown as VariantPrintConfigRecord[])
      : []

    const colorIds = Array.from(
      new Set(
        variantConfigs.flatMap((config) =>
          (config.region_assignments ?? [])
            .map((assignment) => {
              const row = assignment as unknown as {
                color_swatch_id?: string
                color_swatch?: { id?: string } | null
              }
              return row.color_swatch_id ?? row.color_swatch?.id ?? ""
            })
            .filter(Boolean)
        )
      )
    )

    const colors = colorIds.length
      ? await icaCatalogService.listIcaColorSwatches(
          { id: colorIds },
          { take: null }
        )
      : []
    const colorsById = new Map<string, ColorSwatchRecord>(
      colors.map((color) => [color.id, color as unknown as ColorSwatchRecord])
    )

    const stockByChannel = new Map<string, Map<string, number>>()
    const productsByChannel = new Map<string, ProductRow[]>()
    for (const product of visibleProducts) {
      const channelId =
        (product.sales_channels ?? []).find((channel) =>
          salesChannelIds.length ? salesChannelIds.includes(channel.id) : true
        )?.id ?? ""
      const group = productsByChannel.get(channelId) ?? []
      group.push(product)
      productsByChannel.set(channelId, group)
    }

    for (const [channelId, group] of productsByChannel) {
      const variantIds = group.flatMap((product) =>
        (product.variants ?? []).map((variant) => variant.id)
      )
      stockByChannel.set(
        channelId,
        await getAvailableStockByVariantId(
          req.scope,
          variantIds,
          channelId || null
        )
      )
    }

    const configsByProduct = new Map<string, VariantPrintConfigRecord[]>()
    for (const config of variantConfigs) {
      const list = configsByProduct.get(config.product_id) ?? []
      list.push(config)
      configsByProduct.set(config.product_id, list)
    }

    products = visibleProducts.map((product) => {
      const spec = specByProductId.get(product.id) as ProductPrintSpecRecord
      const channelId =
        (product.sales_channels ?? []).find((channel) =>
          salesChannelIds.length ? salesChannelIds.includes(channel.id) : true
        )?.id ?? ""
      const stock = stockByChannel.get(channelId) ?? new Map<string, number>()
      const variants = product.variants ?? []
      const variantOrder = new Map(variants.map((variant, index) => [variant.id, index]))
      const prices = new Map(
        variants.map((variant) => [
          variant.id,
          toAmount(variant.calculated_price?.calculated_amount),
        ])
      )

      const combinations: ListingCombination[] = (configsByProduct.get(product.id) ?? [])
        .filter((config) => prices.has(config.variant_id))
        .sort(
          (a, b) =>
            (variantOrder.get(a.variant_id) ?? 999) -
            (variantOrder.get(b.variant_id) ?? 999)
        )
        .map((config) => {
          const publicConfig = toPublicVariantPrintConfig(
            spec,
            config,
            colorsById,
            stock.get(config.variant_id) ?? 0
          )
          const price = prices.get(config.variant_id) ?? null
          const availability =
            price === null && publicConfig.availability.purchasable
              ? {
                  ...publicConfig.availability,
                  purchasable: false,
                  max_quantity: 0,
                }
              : publicConfig.availability

          return {
            variant_id: publicConfig.variant_id,
            combination_name: publicConfig.combination_name,
            combination_name_ar: publicConfig.combination_name_ar,
            is_multicolor: publicConfig.is_multicolor,
            swatch_colors: publicConfig.swatch_colors,
            color_ids: publicConfig.regions.map((region) => region.color.id),
            price,
            availability,
          }
        })

      const createdAt =
        product.created_at instanceof Date
          ? product.created_at.toISOString()
          : String(product.created_at)

      return {
        id: product.id,
        title: product.title,
        handle: product.handle ?? null,
        description: product.description ?? null,
        thumbnail: product.thumbnail ?? null,
        created_at: createdAt,
        collection_id: product.collection_id ?? null,
        categories: (product.categories ?? []).map((category) => ({
          id: category.id,
          name: category.name,
          handle: category.handle,
          parent_category_id: category.parent_category_id ?? null,
        })),
        combinations,
      }
    })
  }

  const result = listCatalogProducts(
    products,
    {
      category_ids: params.category_id,
      collection_ids: params.collection_id,
      q: params.q,
      color_families: params.color_family,
      multicolor: params.multicolor,
      availability: params.availability,
      min_price: params.min_price,
      max_price: params.max_price,
      order: params.order,
      limit: params.limit,
      offset: params.offset,
      exclude_product_id: params.exclude_product_id,
    },
    allCategories
  )

  return res.status(200).json(result)
}
