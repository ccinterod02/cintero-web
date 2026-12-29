import { clsx } from "clsx"
import type { ComponentProps } from "react"

export function StageButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      {...props}
      type="button"
      className={clsx(
        "min-h-11 rounded-md border border-ink bg-surface-raised px-4 text-[15px] font-semibold text-ink ui-transition aria-pressed:border-petrol aria-pressed:bg-petrol aria-pressed:text-on-petrol focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol",
        className,
      )}
    />
  )
}
