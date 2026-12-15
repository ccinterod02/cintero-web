import { clsx } from "clsx"

type QuantityStepperProps = {
  label: string
  decreaseLabel: string
  increaseLabel: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  disabled?: boolean
  className?: string
}

const stepClasses =
  "flex h-11 w-11 items-center justify-center text-xl text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:text-ink-muted"

export function QuantityStepper({
  label,
  decreaseLabel,
  increaseLabel,
  value,
  onChange,
  min = 1,
  max = 99,
  disabled = false,
  className,
}: QuantityStepperProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={clsx(
        "inline-flex items-center rounded-md border border-ink bg-surface-raised",
        className,
      )}
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
        className={stepClasses}
      >
        <span aria-hidden="true">−</span>
      </button>
      <span aria-live="polite" className="min-w-8 text-center font-semibold">
        {value}
      </span>
      <button
        type="button"
        aria-label={increaseLabel}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className={stepClasses}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  )
}
