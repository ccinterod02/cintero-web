import { model } from "@medusajs/framework/utils"

export const SocialPublication = model
  .define("social_publication", {
    id: model.id({ prefix: "socpub" }).primaryKey(),
    product_id: model.text(),
    channel: model.enum(["instagram", "facebook"]),
    kind: model.enum(["post", "story"]),
    status: model
      .enum([
        "pending",
        "publishing",
        "published",
        "failed",
        "uncertain",
        "skipped",
      ])
      .default("pending"),
    container_id: model.text().nullable(),
    external_id: model.text().nullable(),
    error: model.text().nullable(),
  })
  .indexes([
    {
      on: ["product_id", "channel", "kind"],
      unique: true,
    },
  ])
