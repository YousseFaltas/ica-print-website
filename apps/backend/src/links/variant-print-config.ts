import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"
import IcaCatalogModule from "../modules/ica-catalog"

export default defineLink(ProductModule.linkable.productVariant, {
  linkable: IcaCatalogModule.linkable.icaVariantPrintConfig,
  deleteCascade: true,
})
