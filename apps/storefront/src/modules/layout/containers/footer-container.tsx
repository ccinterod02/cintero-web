import { Footer } from "@components/organisms/footer"
import { buildFooterLinks } from "@modules/layout/lib/navigation"
import { getTranslations } from "next-intl/server"

export async function FooterContainer({
  countryCode,
}: {
  countryCode: string
}) {
  const t = await getTranslations("Layout")

  return (
    <Footer
      navigationLabel={t("footerNavigation")}
      links={buildFooterLinks({
        countryCode,
        labels: {
          howItWorks: t("howItWorks"),
          contact: t("contact"),
          privacy: t("privacy"),
        },
      })}
    />
  )
}
