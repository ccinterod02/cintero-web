import { StageButton } from "@components/atoms/stage-button"
import type { Ref } from "react"

type ModelStageProps = {
  stageRef: Ref<HTMLDivElement>
  labelRefs: { name: string; ref: Ref<HTMLSpanElement> }[]
  status: "loading" | "ready" | "failed"
  loadingLabel: string
  failedLabel: string
  measures: { label: string; visible: boolean; onToggle: () => void }
  center: { label: string; onClick: () => void }
}

export function ModelStage({
  stageRef,
  labelRefs,
  status,
  loadingLabel,
  failedLabel,
  measures,
  center,
}: ModelStageProps) {
  const ready = status === "ready"

  return (
    <div className="absolute inset-0 bg-surface-stage">
      <div ref={stageRef} className="absolute inset-x-0 bottom-16 top-0" />
      <div
        hidden={!ready || !measures.visible}
        className="pointer-events-none absolute inset-x-0 bottom-16 top-0"
      >
        {labelRefs.map(({ name, ref }) => (
          <span
            key={name}
            ref={ref}
            className="absolute left-0 top-0 whitespace-nowrap text-[13px] leading-none tabular-nums"
          />
        ))}
      </div>
      {status === "loading" && (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center text-[15px] text-ink-muted"
        >
          {loadingLabel}
        </p>
      )}
      {status === "failed" && (
        <p
          role="alert"
          className="absolute inset-0 flex items-center justify-center px-6 text-center text-[15px]"
        >
          {failedLabel}
        </p>
      )}
      {ready && (
        <div className="absolute bottom-3 left-3 flex gap-2">
          <StageButton
            aria-pressed={measures.visible}
            onClick={measures.onToggle}
          >
            {measures.label}
          </StageButton>
          <StageButton onClick={center.onClick}>{center.label}</StageButton>
        </div>
      )}
    </div>
  )
}
