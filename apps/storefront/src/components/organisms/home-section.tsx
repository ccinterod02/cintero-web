import Link from "next/link"
import type { ReactNode } from "react"

type HomeSectionProps = {
  title: string
  action?: { label: string; href: string }
  children: ReactNode
}

export function HomeSection({ title, action, children }: HomeSectionProps) {
  return (
    <section className="mx-auto flex max-w-[1200px] flex-col gap-7 px-4 py-10 md:px-6 md:py-14">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-display-l">{title}</h2>
        {action && (
          <Link
            href={action.href}
            className="text-base font-semibold underline"
          >
            {action.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

export function CategoryBand({ names }: { names: string[] }) {
  if (names.length === 0) {
    return null
  }

  return (
    <div className="bg-cobalt px-4 py-7 text-center font-display text-[22px] font-medium italic leading-tight text-on-cobalt md:text-[32px]">
      {names.join(" · ")}
    </div>
  )
}
