import { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { PolicyPage } from "@modules/policies/templates"

export const dynamic = "force-static"
export const revalidate = 60

const CONTACT_EMAIL = "cintero3d@gmail.com"
const AUTHORITY_URL = "https://www.aepd.es"

const SECTIONS = [
  "data",
  "purpose",
  "basis",
  "retention",
  "recipients",
] as const

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Privacy")

  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function PrivacyPage() {
  const t = await getTranslations("Privacy")

  const email = (
    <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  )

  return (
    <PolicyPage title={t("title")}>
      <section>
        <h2 className="text-large-semi mb-2">{t("controllerTitle")}</h2>
        <p>
          {t("controllerText")} {email}.
        </p>
      </section>
      {SECTIONS.map((section) => (
        <section key={section}>
          <h2 className="text-large-semi mb-2">{t(`${section}Title`)}</h2>
          <p>{t(`${section}Text`)}</p>
        </section>
      ))}
      <section>
        <h2 className="text-large-semi mb-2">{t("rightsTitle")}</h2>
        <p>
          {t("rightsText")} {email}.
        </p>
        <p className="mt-2">
          {t("complaintText")}
          <a className="underline" href={AUTHORITY_URL}>
            www.aepd.es
          </a>
          ).
        </p>
      </section>
      <section>
        <h2 className="text-large-semi mb-2">{t("analyticsTitle")}</h2>
        <p>{t("analyticsText")}</p>
        <p className="mt-2">{t("analyticsBasisText")}</p>
      </section>
      <section>
        <h2 className="text-large-semi mb-2">{t("errorsTitle")}</h2>
        <p>{t("errorsText")}</p>
      </section>
      <section>
        <h2 className="text-large-semi mb-2">{t("cookiesTitle")}</h2>
        <p>{t("cookiesText")}</p>
      </section>
    </PolicyPage>
  )
}
