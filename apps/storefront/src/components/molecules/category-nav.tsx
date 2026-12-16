import { clsx } from "clsx"
import Link from "next/link"

export type CategoryNavItem = {
  label: string
  href: string
  current?: boolean
}

export type CategoryNavProps = {
  label: string
  items: CategoryNavItem[]
  onSelect?: (href: string) => void
}

export function CategoryNav({ label, items, onSelect }: CategoryNavProps) {
  return (
    <nav aria-label={label} className="md:w-60 md:shrink-0 md:pt-1">
      <p
        aria-hidden="true"
        className="mb-2 hidden text-label uppercase tracking-[0.1em] text-ink-muted md:block"
      >
        {label}
      </p>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-4 md:mx-0 md:flex-col md:gap-1 md:overflow-visible md:px-0 md:pb-0">
        {items.map((item) => (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              onClick={() => onSelect?.(item.href)}
              aria-current={item.current ? "page" : undefined}
              className={clsx(
                "ui-transition ui-press flex min-h-11 items-center rounded-md border border-ink px-4 text-[15px] font-semibold no-underline md:border-transparent md:px-3 md:text-base md:font-medium",
                item.current
                  ? "bg-ink text-surface md:font-semibold"
                  : "text-ink hover:text-cobalt",
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
