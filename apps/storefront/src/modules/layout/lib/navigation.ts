import type { NavigationLink } from "@components/organisms/header"

type CategoryLink = { name: string; handle: string }

export function buildNavigationLinks({
  countryCode,
  categories,
  newsLabel,
}: {
  countryCode: string
  categories: CategoryLink[]
  newsLabel: string
}): NavigationLink[] {
  return [
    ...categories.map((category) => ({
      label: category.name,
      href: `/${countryCode}/categories/${category.handle}`,
    })),
    { label: newsLabel, href: `/${countryCode}/store` },
  ]
}

export function buildFooterLinks({
  countryCode,
  labels,
}: {
  countryCode: string
  labels: { howItWorks: string; contact: string; privacy: string }
}): NavigationLink[] {
  return [
    { label: labels.howItWorks, href: `/${countryCode}#como` },
    { label: labels.contact, href: `/${countryCode}/contact` },
    { label: labels.privacy, href: `/${countryCode}/privacy` },
  ]
}

export function countCartItems(
  cart: { items?: { quantity: number }[] | null } | null,
) {
  return (cart?.items ?? []).reduce((total, item) => total + item.quantity, 0)
}

export function markCurrentLink(
  links: NavigationLink[],
  pathname: string | null,
): NavigationLink[] {
  return links.map((link) => ({
    ...link,
    current:
      pathname !== null &&
      (pathname === link.href || pathname.startsWith(`${link.href}/`))
        ? true
        : undefined,
  }))
}
