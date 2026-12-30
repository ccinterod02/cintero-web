"use client"

import { ModelStage } from "@components/molecules/model-stage"
import type { HttpTypes } from "@medusajs/types"
import type { ModelScene } from "@modules/products/lib/model-scene"
import {
  modelUrl,
  type ProductModel,
} from "@modules/products/lib/product-model"
import { useLocale, useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"

type ModelViewerContainerProps = {
  product: HttpTypes.StoreProduct
  model: ProductModel
  variant?: HttpTypes.StoreProductVariant
}

const MILLIMETRES = 10

export function ModelViewerContainer({
  product,
  model,
  variant,
}: ModelViewerContainerProps) {
  const t = useTranslations("Product")
  const locale = useLocale()
  const stage = useRef<HTMLDivElement>(null)
  const width = useRef<HTMLSpanElement>(null)
  const height = useRef<HTMLSpanElement>(null)
  const depth = useRef<HTMLSpanElement>(null)
  const [scene, setScene] = useState<ModelScene | null>(null)
  const [failed, setFailed] = useState(false)
  const [measures, setMeasures] = useState(true)

  const src = modelUrl(product.id, model)
  const { width: long, depth: deep, height: tall } = model.size
  const natural = tall / MILLIMETRES
  const heights = (product.variants ?? []).map((item) => item.height ?? natural)
  const tallest = Math.max(...heights, 0) || natural
  const chosen = variant ? (variant.height ?? natural) : undefined
  const finishes = variant && model.finishes[variant.id]

  useEffect(() => {
    let left = false
    let created: ModelScene | undefined
    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })

    const start = async () => {
      try {
        const { createModelScene } =
          await import("@modules/products/lib/model-scene")
        if (left) return
        const next = await createModelScene({
          src,
          size: { width: long, depth: deep, height: tall },
          tallest,
          stage: stage.current!,
          labels: { x: width.current!, y: height.current!, z: depth.current! },
          format: (centimetres) => `${number.format(centimetres)} cm`,
        })
        if (left) return next.dispose()
        created = next
        setScene(next)
      } catch {
        if (!left) setFailed(true)
      }
    }
    void start()

    return () => {
      left = true
      created?.dispose()
      setScene(null)
      setFailed(false)
    }
  }, [src, long, deep, tall, tallest, locale])

  useEffect(() => {
    if (chosen) scene?.setHeight(chosen)
  }, [scene, chosen])

  useEffect(() => {
    if (finishes) scene?.setFinishes(finishes)
  }, [scene, finishes])

  useEffect(() => scene?.showMeasures(measures), [scene, measures])

  return (
    <ModelStage
      stageRef={stage}
      labelRefs={[
        { name: "width", ref: width },
        { name: "height", ref: height },
        { name: "depth", ref: depth },
      ]}
      status={failed ? "failed" : scene ? "ready" : "loading"}
      loadingLabel={t("viewer.loading")}
      failedLabel={t("viewer.failed")}
      measures={{
        label: t("viewer.measures"),
        visible: measures,
        onToggle: () => setMeasures((visible) => !visible),
      }}
      center={{ label: t("viewer.center"), onClick: () => scene?.center() }}
    />
  )
}
