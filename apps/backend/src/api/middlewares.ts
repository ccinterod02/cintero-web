import {
  configureStoreSearch,
  defineMiddlewares,
  errorHandler,
  getHttpResponseFromError,
  type MedusaErrorHandlerFunction,
} from '@medusajs/framework/http'
import { reportError } from '../lib/error-reporting'

const respondToError = errorHandler()

const reportAndRespond: MedusaErrorHandlerFunction = (error, req, res, next) => {
  if (getHttpResponseFromError(error).statusCode >= 500) {
    reportError(error, `${req.method} ${req.route?.path ?? ''}`.trim())
  }

  respondToError(error, req, res, next)
}

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  errorHandler: reportAndRespond,
  routes: [
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
  ],
})
