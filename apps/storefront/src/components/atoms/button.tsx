import { clsx } from "clsx"
import Link from "next/link"
import type { ComponentProps } from "react"

type Variant = "primary" | "secondary"

type Appearance = {
  variant?: Variant
  fullWidth?: boolean
}

const baseClasses =
  "inline-flex min-h-[52px] items-center justify-center rounded-md px-7 font-sans text-[17px] font-semibold no-underline ui-transition ui-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-50"

const variantClasses: Record<Variant, string> = {
  primary: "bg-cobalt text-on-cobalt hover:bg-ink",
  secondary:
    "border-[1.5px] border-ink bg-transparent text-ink hover:bg-ink hover:text-surface",
}

export function buttonClasses({
  variant = "primary",
  fullWidth = false,
}: Appearance = {}) {
  return clsx(baseClasses, variantClasses[variant], fullWidth && "w-full")
}

type ButtonProps = ComponentProps<"button"> & Appearance

export function Button({
  variant,
  fullWidth,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={clsx(buttonClasses({ variant, fullWidth }), className)}
    />
  )
}

type ButtonLinkProps = ComponentProps<typeof Link> & Appearance

export function ButtonLink({
  variant,
  fullWidth,
  className,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      {...props}
      className={clsx(buttonClasses({ variant, fullWidth }), className)}
    />
  )
}
