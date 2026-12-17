import { model } from "@medusajs/framework/utils"

export const SocialToken = model
  .define("social_token", {
    id: model.id({ prefix: "soctok" }).primaryKey(),
    channel: model.enum(["instagram"]),
    access_token: model.text(),
    seed_digest: model.text(),
    obtained_at: model.dateTime(),
    expires_at: model.dateTime().nullable(),
  })
  .indexes([
    {
      on: ["channel"],
      unique: true,
    },
  ])
