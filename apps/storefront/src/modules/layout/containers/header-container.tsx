import { CurrentLinkHeader } from "@modules/layout/containers/current-link-header"
import { retrieveCart } from "@lib/data/cart"
import { listCategories } from "@lib/data/categories"
import {
  buildNavigationLinks,
  countCartItems,
} from "@modules/layout/lib/navigation"
import { getTranslations } from "next-intl/server"

export async function HeaderContainer({
  countryCode,
}: {
  countryCode: string
}) {
  const [t, categories, cart] = await Promise.all([
    getTranslations("Layout"),
    listCategories({ parent_category_id: "null" }),
    retrieveCart().catch(() => null),
  ])

  return (
    <CurrentLinkHeader
      homeHref={`/${countryCode}`}
      navigationLabel={t("navigation")}
      menuLabel={t("menu")}
      links={buildNavigationLinks({
        countryCode,
        categories,
        newsLabel: t("news"),
      })}
      cart={{
        href: `/${countryCode}/cart`,
        label: t("cart", { count: countCartItems(cart) }),
        count: countCartItems(cart),
      }}
    />
  )
}
