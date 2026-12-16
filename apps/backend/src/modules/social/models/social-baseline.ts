import { model } from "@medusajs/framework/utils"

export const SocialBaseline = model.define("social_baseline", {
  id: model.id({ prefix: "socbase" }).primaryKey(),
})
