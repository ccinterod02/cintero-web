import { model } from "@medusajs/framework/utils"

export const ProductModel = model
  .define("product_model", {
    id: model.id({ prefix: "pmodel" }).primaryKey(),
    product_id: model.text(),
    status: model
      .enum(["queued", "rendering", "ready", "failed"])
      .default("queued"),
    parts: model.json(),
    combinations: model.json(),
    views: model.json(),
    photos: model.json(),
    viewer: model.boolean().default(true),
    model_file: model.text().nullable(),
    size: model.json().nullable(),
    lease: model.text().nullable(),
    lease_expires_at: model.dateTime().nullable(),
    attempts: model.number().default(0),
    error: model.text().nullable(),
    applied_at: model.dateTime().nullable(),
    notified_at: model.dateTime().nullable(),
    delivery_attempts: model.number().default(0),
  })
  .indexes([
    { on: ["product_id"], unique: true },
    { on: ["status", "lease_expires_at"] },
  ])
