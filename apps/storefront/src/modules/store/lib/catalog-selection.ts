export type CatalogCategoryLink = {
  name: string
  handle: string
  href: string
}

export type PendingSelection = { href: string; from: string | undefined }

export type CatalogTitle = { kind: "all" } | { kind: "category"; name: string }

export function resolveSelectedHref(
  pathname: string | null,
  storeHref: string,
  categories: CatalogCategoryLink[],
) {
  if (pathname === null) {
    return undefined
  }

  if (pathname === storeHref) {
    return storeHref
  }

  return categories.find(
    (category) =>
      pathname === category.href || pathname.startsWith(`${category.href}/`),
  )?.href
}

export function applyPendingSelection(
  resolvedHref: string | undefined,
  pending: PendingSelection | null,
) {
  return pending !== null && pending.from === resolvedHref
    ? pending.href
    : resolvedHref
}

export function titleForSelection(
  selectedHref: string | undefined,
  storeHref: string,
  categories: CatalogCategoryLink[],
): CatalogTitle {
  const category =
    selectedHref === undefined || selectedHref === storeHref
      ? undefined
      : categories.find((candidate) => candidate.href === selectedHref)

  return category ? { kind: "category", name: category.name } : { kind: "all" }
}
