import { clsx } from "clsx"
import { useId } from "react"

const nozzlePath =
  "M72 9 Q72 6 75 6 H109 Q112 6 112 9 V30 H104 L98 46 H96 L92 56 L88 46 H86 L80 30 H72 Z"

const filamentPath =
  "M92 56 V78 H130 L108 104 C126 102 138 112 138 127 C138 143 124 153 108 153 C97 153 89 149 84 142"

function Mark({ label }: { label?: string }) {
  const maskId = `nozzle-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const accessibility = label
    ? { role: "img", "aria-label": label }
    : { "aria-hidden": true }

  return (
    <svg
      viewBox="20 0 160 205"
      className="h-[1.42em] w-[1.1em] shrink-0"
      {...accessibility}
    >
      <mask
        id={maskId}
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="200"
        height="210"
      >
        <rect x="0" y="0" width="200" height="210" fill="white" />
        <path
          d={nozzlePath}
          fill="black"
          stroke="black"
          strokeWidth="12"
          strokeLinejoin="round"
        />
      </mask>
      <path
        d="M161 64 A72 72 0 1 0 161 166"
        fill="none"
        className="stroke-cobalt"
        strokeWidth="22"
        strokeLinecap="round"
        mask={`url(#${maskId})`}
      />
      <path
        d={filamentPath}
        fill="none"
        className="stroke-ink"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={nozzlePath} className="fill-ink" />
    </svg>
  )
}

type LogoProps = {
  variant?: "full" | "mark"
  className?: string
}

export function Logo({ variant = "full", className }: LogoProps) {
  if (variant === "mark") {
    return (
      <span className={clsx("inline-flex", className)}>
        <Mark label="cintero3d" />
      </span>
    )
  }

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-[0.3em] font-display font-semibold leading-none",
        className,
      )}
    >
      <Mark />
      <span>
        cintero<em className="text-cobalt">3d</em>
      </span>
    </span>
  )
}
