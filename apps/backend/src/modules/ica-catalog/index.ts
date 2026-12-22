import { Module } from "@medusajs/framework/utils"
import IcaCatalogModuleService from "./service"

export const ICA_CATALOG_MODULE = "icaCatalog"

export default Module(ICA_CATALOG_MODULE, {
  service: IcaCatalogModuleService,
})
