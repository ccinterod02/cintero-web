import Link from "next/link"

export type BreadcrumbProps = {
  label: string
  items: { label: string; href: string }[]
  current: string
}

export function Breadcrumb({ label, items, current }: BreadcrumbProps) {
  return (
    <nav aria-label={label} className="text-sm text-ink-muted">
      <ol className="flex flex-wrap items-center gap-x-2">
        {items.map((item) => (
          <li key={item.href} className="flex items-center gap-x-2">
            <Link
              href={item.href}
              className="ui-transition text-ink-muted hover:text-cobalt"
            >
              {item.label}
            </Link>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li>
          <span aria-current="page">{current}</span>
        </li>
      </ol>
    </nav>
  )
}
