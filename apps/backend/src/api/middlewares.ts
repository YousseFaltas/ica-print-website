import {
  configureStoreSearch,
  defineMiddlewares,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  CreateColorSwatchSchema,
  ListColorsQuerySchema,
  SaveProductCombinationSchema,
  UpdateColorSwatchSchema,
  UpsertProductPrintSpecSchema,
  UpsertVariantPrintConfigSchema,
} from "./admin/ica-catalog/validators"
import { ListIcaCatalogProductsQuerySchema } from "./store/ica-catalog/products/validators"
import {
  prepareIcaCartCompletion,
  recordIcaOrderManufacturingRevisions,
  recordIcaQuotedPrices,
  stripClientIcaMetadata,
} from "./middlewares/ica-checkout"
import { CreateManufacturingRevisionSchema } from "./admin/ica-manufacturing/validators"
import { ICA_STL_MAX_BYTES } from "../lib/ica-manufacturing"
import multer from "multer"

const manufacturingUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: ICA_STL_MAX_BYTES, files: 1 },
})

const receiveManufacturingUpload = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  manufacturingUpload.single("file")(req, res, (error: unknown) => {
    if (!error) {
      return next()
    }
    const message =
      error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
        ? "The STL file is larger than 100 MB"
        : error instanceof Error && error.message
          ? error.message
          : "The STL file could not be uploaded"
    res.status(400).json({
      type: MedusaError.Types.INVALID_DATA,
      message,
    })
  })
}

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      method: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      method: ["GET"],
      matcher: "/admin/ica-catalog/colors",
      middlewares: [validateAndTransformQuery(ListColorsQuerySchema, {})],
    },
    {
      method: ["POST"],
      matcher: "/admin/ica-catalog/colors",
      middlewares: [validateAndTransformBody(CreateColorSwatchSchema)],
    },
    {
      method: ["POST"],
      matcher: "/admin/ica-catalog/colors/:id",
      middlewares: [validateAndTransformBody(UpdateColorSwatchSchema)],
    },
    {
      method: ["POST"],
      matcher: "/admin/ica-catalog/products/:id/print-spec",
      middlewares: [validateAndTransformBody(UpsertProductPrintSpecSchema)],
    },
    {
      method: ["POST"],
      matcher: "/admin/ica-catalog/products/:id/combinations",
      middlewares: [validateAndTransformBody(SaveProductCombinationSchema)],
    },
    {
      method: ["POST"],
      matcher: "/admin/ica-catalog/variants/:id/print-config",
      middlewares: [validateAndTransformBody(UpsertVariantPrintConfigSchema)],
    },
    {
      method: ["GET"],
      matcher: "/store/ica-catalog/colors",
      middlewares: [validateAndTransformQuery(ListColorsQuerySchema, {})],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/complete",
      middlewares: [
        prepareIcaCartCompletion,
        recordIcaOrderManufacturingRevisions,
      ],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/line-items",
      middlewares: [stripClientIcaMetadata, recordIcaQuotedPrices],
    },
    {
      method: ["POST"],
      matcher: "/store/carts/:id/line-items/:line_id",
      middlewares: [stripClientIcaMetadata, recordIcaQuotedPrices],
    },
    {
      method: ["POST"],
      matcher: "/admin/ica-manufacturing/products/:id/revisions",
      middlewares: [
        receiveManufacturingUpload,
        validateAndTransformBody(CreateManufacturingRevisionSchema),
      ],
    },
    {
      method: ["GET"],
      matcher: "/store/ica-catalog/products",
      middlewares: [
        validateAndTransformQuery(ListIcaCatalogProductsQuerySchema, {}),
      ],
    },
  ],
})
