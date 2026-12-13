import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

jest.setTimeout(60 * 1000)

medusaIntegrationTestRunner({
  inApp: true,
  testSuite: ({ api }) => {
    describe("GET /health", () => {
      it("responds with 200", async () => {
        const response = await api.get("/health")

        expect(response.status).toEqual(200)
      })
    })
  },
})
