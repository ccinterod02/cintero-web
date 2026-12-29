import { NotFoundContainer } from "@modules/layout/containers/not-found-container"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("NotFound")

  return { title: t("metaTitle") }
}

export default function NotFound() {
  return <NotFoundContainer kind="cart" />
}
