import { Module } from "@medusajs/framework/utils"
import ProductModelModuleService from "./service"

export const PRODUCT_MODEL_MODULE = "productModel"

export default Module(PRODUCT_MODEL_MODULE, {
  service: ProductModelModuleService,
})
