import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

const OPTION_NAME = "A convenir"
const OPTION_TYPE_CODE = "arranged_with_customer"
const COUNTRY_CODE = "es"

export default async function arrangedDeliveryOption({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: existing } = await query.graph({
    entity: "shipping_option",
    fields: ["id"],
    filters: { name: OPTION_NAME },
  })
  if (existing.length) {
    return
  }

  const { data: zones } = await query.graph({
    entity: "service_zone",
    fields: [
      "id",
      "shipping_options.shipping_profile_id",
      "geo_zones.country_code",
    ],
  })
  const zone = zones.find((candidate) =>
    candidate.geo_zones.some(
      (geoZone) => geoZone.country_code === COUNTRY_CODE,
    ),
  )
  const shippingProfileId = zone?.shipping_options?.[0]?.shipping_profile_id

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "countries.iso_2"],
  })
  const region = regions.find((candidate) =>
    candidate.countries.some((country) => country?.iso_2 === COUNTRY_CODE),
  )

  if (!zone || !shippingProfileId || !region) {
    logger.warn(
      `Skipped "${OPTION_NAME}" shipping option: no service zone, shipping profile or region for "${COUNTRY_CODE}".`,
    )
    return
  }

  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: OPTION_NAME,
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: zone.id,
        shipping_profile_id: shippingProfileId,
        type: {
          label: OPTION_NAME,
          description: "Delivery arranged directly with the customer.",
          code: OPTION_TYPE_CODE,
        },
        prices: [
          { currency_code: "eur", amount: 0 },
          { region_id: region.id, amount: 0 },
        ],
        rules: [
          { attribute: "enabled_in_store", value: "true", operator: "eq" },
          { attribute: "is_return", value: "false", operator: "eq" },
        ],
      },
    ],
  })
  logger.info(`Created "${OPTION_NAME}" shipping option.`)
}
