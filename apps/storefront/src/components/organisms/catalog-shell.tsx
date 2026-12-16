"use client"

import { CategoryNav } from "@components/molecules/category-nav"
import {
  applyPendingSelection,
  resolveSelectedHref,
  titleForSelection,
  type CatalogCategoryLink,
  type PendingSelection,
} from "@modules/store/lib/catalog-selection"
import { usePathname } from "next/navigation"
import { useState, type ReactNode } from "react"

export type CatalogShellProps = {
  storeHref: string
  allLabel: string
  allTitle: { start: string; accent: string }
  navigationLabel: string
  categories: CatalogCategoryLink[]
  children: ReactNode
}

export function CatalogShell({
  storeHref,
  allLabel,
  allTitle,
  navigationLabel,
  categories,
  children,
}: CatalogShellProps) {
  const pathname = usePathname()
  const [pending, setPending] = useState<PendingSelection | null>(null)
  const [pendingPathname, setPendingPathname] = useState(pathname)
  if (pendingPathname !== pathname) {
    setPendingPathname(pathname)
    setPending(null)
  }
  const resolvedHref = resolveSelectedHref(pathname, storeHref, categories)
  const selectedHref = applyPendingSelection(resolvedHref, pending)
  const title = titleForSelection(selectedHref, storeHref, categories)

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 md:px-6 md:pb-20 md:pt-14">
      <header className="pb-4 md:pb-8">
        <h1 className="font-display text-[36px] font-semibold leading-10 md:text-[56px] md:leading-[60px]">
          {title.kind === "all" ? (
            <>
              {allTitle.start}
              <em className="text-cobalt">{allTitle.accent}</em>
            </>
          ) : (
            title.name
          )}
        </h1>
      </header>
      <div className="flex flex-col gap-0 md:flex-row md:items-start md:gap-12">
        <CategoryNav
          label={navigationLabel}
          onSelect={(href) => setPending({ href, from: resolvedHref })}
          items={[
            {
              label: allLabel,
              href: storeHref,
              current: selectedHref === storeHref,
            },
            ...categories.map((category) => ({
              label: category.name,
              href: category.href,
              current: selectedHref === category.href,
            })),
          ]}
        />
        {children}
      </div>
    </div>
  )
}
