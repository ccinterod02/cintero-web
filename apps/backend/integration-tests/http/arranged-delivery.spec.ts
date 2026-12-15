import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createShippingProfilesWorkflow } from "@medusajs/medusa/core-flows"
import initialDataSeed from "../../src/migration-scripts/initial-data-seed"
import arrangedDelivery from "../../src/migration-scripts/storefront-delivery-option"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("arranged delivery option", () => {
      let headers: Record<string, string>
      let regionId: string
      let salesChannelId: string

      beforeAll(async () => {
        const container = getContainer()
        const query = container.resolve(ContainerRegistrationKeys.QUERY)

        await createShippingProfilesWorkflow(container).run({
          input: {
            data: [{ name: "Default Shipping Profile", type: "default" }],
          },
        })
        await initialDataSeed({ container })

        const { data: salesChannels } = await query.graph({
          entity: "sales_channels",
          fields: ["id", "stock_locations.id"],
        })
        salesChannelId = salesChannels.find(
          (channel) => (channel.stock_locations ?? []).length > 0,
        )!.id

        const { data: keys } = await query.graph({
          entity: "api_key",
          fields: ["token", "sales_channels.id"],
          filters: { type: "publishable" },
        })
        headers = {
          "x-publishable-api-key": keys.find((key) =>
            (key.sales_channels ?? []).some(
              (channel) => channel?.id === salesChannelId,
            ),
          )!.token,
        }

        await arrangedDelivery({ container })
      })

      const createSpanishCart = async () => {
        const { data: regions } = await api.get("/store/regions", { headers })
        const spain = regions.regions.find(
          (region: { countries: { iso_2: string }[] }) =>
            region.countries.some((country) => country.iso_2 === "es"),
        )
        regionId = spain.id
        const { data } = await api.post(
          "/store/carts",
          {
            region_id: regionId,
            sales_channel_id: salesChannelId,
            shipping_address: { country_code: "es" },
          },
          { headers },
        )
        return data.cart.id as string
      }

      it("offers the arranged option at zero for a Spanish cart", async () => {
        const cartId = await createSpanishCart()
        const { data } = await api.get(
          `/store/shipping-options?cart_id=${cartId}&fields=+type.code`,
          { headers },
        )

        const arranged = data.shipping_options.filter(
          (option: { name: string }) => option.name === "A convenir",
        )
        expect(arranged).toHaveLength(1)
        expect(arranged[0].amount).toBe(0)
        expect(arranged[0].type.code).toBe("arranged_with_customer")
      })

      it("does not create a second option when run again", async () => {
        await arrangedDelivery({ container: getContainer() })

        const cartId = await createSpanishCart()
        const { data } = await api.get(
          `/store/shipping-options?cart_id=${cartId}`,
          {
            headers,
          },
        )

        const arranged = data.shipping_options.filter(
          (option: { name: string }) => option.name === "A convenir",
        )
        expect(arranged).toHaveLength(1)
      })
    })
  },
})
