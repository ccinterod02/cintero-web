import { ProductCard } from "@components/molecules/product-card"
import { CategoryTile } from "@components/molecules/category-tile"
import { Hero } from "@components/organisms/hero"
import { CategoryBand, HomeSection } from "@components/organisms/home-section"
import { HowItWorks } from "@components/organisms/how-it-works"
import { listCategories } from "@lib/data/categories"
import { getCollectionByHandle } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import {
  putMainFirst,
  toCategoryTiles,
  toHero,
  toHeroImage,
  toProductCards,
} from "@modules/home/lib/home-content"
import { getLocale, getTranslations } from "next-intl/server"

const CARD_LIMIT = 4
const FEATURED_LIMIT = 20
const FEATURED_COLLECTION = "portada"

const listNewest = async (
  countryCode: string,
  query: { limit: number; collection_id?: string[]; handle?: string },
) => {
  const { response } = await listProducts({
    countryCode,
    queryParams: {
      order: "-created_at",
      fields: "*variants.calculated_price,*categories",
      ...query,
    },
  })

  return response.products
}

const listFeatured = async (countryCode: string) => {
  const collection = await getCollectionByHandle(FEATURED_COLLECTION)
  if (!collection) {
    return []
  }

  const collection_id = [collection.id]
  const products = await listNewest(countryCode, {
    limit: FEATURED_LIMIT,
    collection_id,
  })
  const main = collection.metadata?.principal

  if (
    typeof main !== "string" ||
    !main ||
    products.some(({ handle }) => handle === main)
  ) {
    return putMainFirst(products, main)
  }

  return [
    ...(await listNewest(countryCode, {
      limit: 1,
      collection_id,
      handle: main,
    })),
    ...products,
  ]
}

export async function HomeContainer({ countryCode }: { countryCode: string }) {
  const [t, locale, categories, newest, featured] = await Promise.all([
    getTranslations("Home"),
    getLocale(),
    listCategories({ parent_category_id: "null" }),
    listNewest(countryCode, { limit: CARD_LIMIT }),
    listFeatured(countryCode),
  ])

  const categoryImages = await Promise.all(
    categories.map((category) =>
      listProducts({
        countryCode,
        queryParams: {
          category_id: [category.id],
          limit: 5,
          order: "-created_at",
          fields: "thumbnail,title",
        },
      }).then(({ response }) => toHeroImage(response.products)),
    ),
  )

  const tiles = toCategoryTiles({
    countryCode,
    categories: categories.map((category, index) => ({
      name: category.name,
      handle: category.handle,
      image: categoryImages[index],
    })),
    actionLabel: t("exploreAction"),
  })
  const hero = toHero(featured, countryCode) ?? toHero(newest, countryCode)
  const otherFeatured = featured
    .filter((product) => product !== hero?.product)
    .slice(0, CARD_LIMIT)
  const cards = toProductCards({
    countryCode,
    locale,
    products: otherFeatured.length ? otherFeatured : newest,
  })

  return (
    <>
      <Hero
        headlineStart={t("heroHeadlineStart")}
        headlineAccent={t("heroHeadlineAccent")}
        headlineEnd={t("heroHeadlineEnd")}
        description={t("heroDescription")}
        primaryAction={{
          label: t("heroPrimaryAction"),
          href: `/${countryCode}/store`,
        }}
        secondaryAction={{ label: t("heroSecondaryAction"), href: "#como" }}
        image={hero?.image}
      />
      <CategoryBand names={categories.map((category) => category.name)} />
      {tiles.length > 0 && (
        <HomeSection title={t("exploreTitle")}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
            {tiles.map((tile) => (
              <CategoryTile key={tile.href} {...tile} />
            ))}
          </div>
        </HomeSection>
      )}
      {cards.length > 0 && (
        <HomeSection
          title={t(otherFeatured.length ? "featuredTitle" : "newsTitle")}
          action={{ label: t("newsAction"), href: `/${countryCode}/store` }}
        >
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-4 md:gap-7">
            {cards.map((card) => (
              <ProductCard key={card.href} {...card} />
            ))}
          </div>
        </HomeSection>
      )}
      <HowItWorks
        titleStart={t("stepsTitleStart")}
        titleAccent={t("stepsTitleAccent")}
        steps={(["choose", "order", "contact", "print"] as const).map(
          (step) => ({
            title: t(`steps.${step}.title`),
            description: t(`steps.${step}.description`),
          }),
        )}
      />
    </>
  )
}
