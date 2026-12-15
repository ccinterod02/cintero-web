import { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { PolicyPage } from "@modules/policies/templates"

export const dynamic = "force-static"
export const revalidate = 60

const CONTACT_EMAIL = "cintero3d@gmail.com"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Contact")

  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function ContactPage() {
  const t = await getTranslations("Contact")

  return (
    <PolicyPage title={t("title")}>
      <p>
        {t("text")}{" "}
        <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </PolicyPage>
  )
}
