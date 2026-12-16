import Link from "next/link"

export type SortMenuOption = {
  label: string
  href: string
  current?: boolean
}

export type SortMenuProps = {
  label: string
  navigationLabel: string
  options: SortMenuOption[]
}

export function SortMenu({ label, navigationLabel, options }: SortMenuProps) {
  return (
    <nav aria-label={navigationLabel} className="relative flex justify-end">
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-[15px] font-semibold md:rounded-md md:border md:border-ink md:bg-surface-raised md:px-3.5 [&::-webkit-details-marker]:hidden">
          {label}
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>
        <ul className="absolute right-0 z-10 mt-1 flex min-w-[220px] flex-col rounded-md border border-ink bg-surface-raised py-1">
          {options.map((option) => (
            <li key={option.href}>
              <Link
                href={option.href}
                aria-current={option.current ? "true" : undefined}
                className="ui-transition flex min-h-11 items-center px-3.5 text-[15px] font-medium no-underline hover:text-cobalt aria-[current=true]:font-semibold aria-[current=true]:underline"
              >
                {option.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  )
}
