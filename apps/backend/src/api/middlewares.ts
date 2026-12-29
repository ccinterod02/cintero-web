import {
  configureStoreSearch,
  defineMiddlewares,
  errorHandler,
  getHttpResponseFromError,
  validateAndTransformBody,
  type MedusaErrorHandlerFunction,
} from "@medusajs/framework/http"
import { reportError } from "../lib/error-reporting"
import { CreateProductModel } from "./admin/product-models/route"
import { CompleteJob } from "./render/jobs/[id]/complete/route"
import { FailJob } from "./render/jobs/[id]/fail/route"
import { onlyRenderWorker } from "./render/worker"

const respondToError = errorHandler()

const reportAndRespond: MedusaErrorHandlerFunction = (
  error,
  req,
  res,
  next,
) => {
  if (getHttpResponseFromError(error).statusCode >= 500) {
    reportError(error, `${req.method} ${req.route?.path ?? ""}`.trim())
  }

  respondToError(error, req, res, next)
}

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  errorHandler: reportAndRespond,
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
      method: ["POST"],
      matcher: "/admin/product-models",
      middlewares: [validateAndTransformBody(CreateProductModel)],
    },
    {
      matcher: "/render/*",
      middlewares: [onlyRenderWorker],
    },
    {
      method: ["POST"],
      matcher: "/render/jobs/:id/complete",
      middlewares: [validateAndTransformBody(CompleteJob)],
    },
    {
      method: ["POST"],
      matcher: "/render/jobs/:id/fail",
      middlewares: [validateAndTransformBody(FailJob)],
    },
  ],
})
