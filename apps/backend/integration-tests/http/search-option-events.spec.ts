import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  createProductOptionsWorkflow,
  createProductsWorkflow,
  deleteProductOptionsWorkflow,
  updateProductOptionsWorkflow,
  updateProductOptionValuesWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import { resolveProductIds } from "../../src/search/helpers/resolve-product-ids"

jest.setTimeout(120 * 1000)

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("search index after option changes", () => {
      const query = () =>
        getContainer().resolve(ContainerRegistrationKeys.QUERY)

      beforeEach(async () => {
        const search = getContainer().resolve(Modules.SEARCH)
        const plan = await search.createIndexMigrationPlan()
        await search.executeIndexMigrationPlan(
          plan.filter((action) => action.action !== "drop"),
        )
        await search.reindex({ index: "product" })
      })

      const indexedOptionValues = async (productId: string) => {
        const { search_result } = await query().search({
          entity: "product",
          fields: ["id", "option_values"],
          filters: { id: productId },
        })
        const [hit] = search_result.hits as {
          document?: { option_values?: string[] }
        }[]
        return [...(hit?.document?.option_values ?? [])].sort()
      }

      const waitForOptionValues = async (
        productId: string,
        expected: string[],
      ) => {
        let actual: string[] = []
        for (let attempt = 0; attempt < 100; attempt++) {
          actual = await indexedOptionValues(productId)
          if (JSON.stringify(actual) === JSON.stringify([...expected].sort()))
            return
          await wait(100)
        }
        expect(actual).toEqual([...expected].sort())
      }

      const createGlobalColour = async (title: string) => {
        const { result } = await createProductOptionsWorkflow(
          getContainer(),
        ).run({
          input: {
            product_options: [{ title, values: ["Rojo", "Azul", "Verde"] }],
          },
        })
        const [option] = result
        const valueId = (value: string) =>
          option.values.find((v) => v.value === value)!.id
        return { option, valueId }
      }

      const createProduct = async (
        handle: string,
        input: Record<string, unknown>,
      ) => {
        const { result } = await createProductsWorkflow(getContainer()).run({
          input: {
            products: [
              {
                title: `Tray ${handle}`,
                handle,
                status: ProductStatus.PUBLISHED,
                ...input,
              } as any,
            ],
          },
        })
        return result[0]
      }

      const createColouredProduct = async (handle: string, title: string) => {
        const colour = await createGlobalColour(title)
        const product = await createProduct(handle, {
          options: [
            {
              id: colour.option.id,
              value_ids: [colour.valueId("Rojo"), colour.valueId("Azul")],
            },
          ],
          variants: ["Rojo", "Azul"].map((value) => ({
            title: value,
            sku: `${handle}-${value}`,
            options: { [title]: value },
            prices: [{ currency_code: "eur", amount: 10 }],
          })),
        })
        await waitForOptionValues(product.id, [
          `${title}:Rojo`,
          `${title}:Azul`,
        ])
        return { ...colour, product }
      }

      it("re-indexes the products of a global option when one of its values is renamed", async () => {
        const { product, valueId } = await createColouredProduct(
          "tray-value",
          "Color A",
        )

        await updateProductOptionValuesWorkflow(getContainer()).run({
          input: { id: valueId("Rojo"), update: { value: "Rojo escarlata" } },
        })

        await waitForOptionValues(product.id, [
          "Color A:Rojo escarlata",
          "Color A:Azul",
        ])
      })

      it("re-indexes the products of a global option when the option is renamed", async () => {
        const { product, option } = await createColouredProduct(
          "tray-title",
          "Color B",
        )

        await updateProductOptionsWorkflow(getContainer()).run({
          input: { selector: { id: option.id }, update: { title: "Colour B" } },
        })

        await waitForOptionValues(product.id, [
          "Colour B:Rojo",
          "Colour B:Azul",
        ])
      })

      it("re-indexes a product when a value of its own option is renamed", async () => {
        const product = await createProduct("tree-size", {
          options: [{ title: "Tamaño", values: ["Grande", "Pequeño"] }],
          variants: ["Grande", "Pequeño"].map((value) => ({
            title: value,
            sku: `tree-size-${value}`,
            options: { Tamaño: value },
            prices: [{ currency_code: "eur", amount: 10 }],
          })),
        })
        await waitForOptionValues(product.id, [
          "Tamaño:Grande",
          "Tamaño:Pequeño",
        ])
        const [own] = await getContainer()
          .resolve("product")
          .listProductOptionValues(
            { value: "Grande" },
            { relations: ["option"] },
          )

        await updateProductOptionValuesWorkflow(getContainer()).run({
          input: { id: own.id, update: { value: "Grande XL" } },
        })

        await waitForOptionValues(product.id, [
          "Tamaño:Grande XL",
          "Tamaño:Pequeño",
        ])
      })

      it("resolves no products for a deleted option nobody used", async () => {
        const { option } = await createGlobalColour("Size")

        await deleteProductOptionsWorkflow(getContainer()).run({
          input: { ids: [option.id] },
        })

        await expect(
          resolveProductIds(
            { name: "product-option.deleted", data: { id: option.id } },
            { container: { query: query() } } as any,
          ),
        ).resolves.toEqual([])
      })
    })
  },
})
