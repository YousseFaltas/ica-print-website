import { Module } from "@medusajs/framework/utils"
import IcaManufacturingModuleService from "./service"

export const ICA_MANUFACTURING_MODULE = "icaManufacturing"

export default Module(ICA_MANUFACTURING_MODULE, {
  service: IcaManufacturingModuleService,
})
