import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SOCIAL_MODULE } from "../modules/social"

export default async function recordSocialBaseline({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const social = container.resolve(SOCIAL_MODULE) as any

  const { data } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { status: "published" },
  })
  const ids = data.map((product: { id: string }) => product.id)
  await social.recordBaseline(ids)
  logger.info(`Recorded social baseline for ${ids.length} published products`)
}
