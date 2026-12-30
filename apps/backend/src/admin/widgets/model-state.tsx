import { defineWidgetConfig } from "@medusajs/admin-sdk"
import {
  Button,
  Container,
  Heading,
  StatusBadge,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { useTranslation } from "react-i18next"
import { LoadFailed } from "../components/load-failed"
import {
  applyPhotos,
  getModelState,
  retryRender,
  type ModelState as State,
} from "../lib/product-models-api"

const POLL_MS = 10_000

const COLORS = {
  queued: "grey",
  rendering: "blue",
  ready: "green",
  waiting: "orange",
  failed: "red",
} as const

const stageOf = ({ status, applied }: State): keyof typeof COLORS =>
  status === "ready" && !applied ? "waiting" : status

const ModelState = ({ data: product }: { data: { id: string } }) => {
  const { t } = useTranslation()
  const queries = useQueryClient()
  const queryKey = ["product-model", product.id]
  const {
    data: state,
    isLoadingError: stateFailed,
    refetch: loadState,
  } = useQuery({
    queryKey,
    queryFn: () => getModelState(product.id),
    refetchInterval: ({ state: { data } }) =>
      data && data.status !== "failed" && !data.applied ? POLL_MS : false,
  })
  const action = useMutation({
    mutationFn: (run: (id: string) => Promise<State>) => run(product.id),
    onSuccess: async (next) => {
      await queries.cancelQueries({ queryKey })
      queries.setQueryData(queryKey, next)
    },
    onError: (error) =>
      toast.error(t("productModel.state.actionFailed"), {
        description: error.message,
      }),
  })

  const applied = state?.applied

  useEffect(() => {
    if (applied) void queries.invalidateQueries({ queryKey: ["products"] })
  }, [applied, queries])

  if (stateFailed) {
    return (
      <Container className="flex flex-col gap-y-3 px-6 py-4">
        <Heading level="h2">{t("productModel.state.heading")}</Heading>
        <LoadFailed
          message={t("productModel.state.loadFailed")}
          onRetry={loadState}
        />
      </Container>
    )
  }

  if (!state) return null

  const stage = stageOf(state)

  return (
    <Container className="flex flex-col gap-y-3 px-6 py-4">
      <div className="flex items-center justify-between">
        <Heading level="h2">{t("productModel.state.heading")}</Heading>
        <StatusBadge color={COLORS[stage]}>
          {t(`productModel.state.${stage}`)}
        </StatusBadge>
      </div>
      <Text size="small" className="text-ui-fg-subtle">
        {t("productModel.state.photos", {
          photos: state.photos,
          total: state.total,
        })}
      </Text>
      {stage === "failed" && (
        <>
          <Text size="small">{state.error}</Text>
          <Button
            size="small"
            variant="secondary"
            isLoading={action.isPending}
            onClick={() => action.mutate(retryRender)}
          >
            {t("productModel.state.retry")}
          </Button>
        </>
      )}
      {stage === "waiting" && (
        <>
          <Text size="small">{t("productModel.state.applyHint")}</Text>
          <Button
            size="small"
            isLoading={action.isPending}
            onClick={() => action.mutate(applyPhotos)}
          >
            {t("productModel.state.apply")}
          </Button>
        </>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  id: "model-state",
  zone: "product.details.side",
})

export default ModelState
