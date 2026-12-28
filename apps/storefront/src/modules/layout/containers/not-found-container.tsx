import { NotFoundMessage } from "@components/organisms/not-found-message"
import { getTranslations } from "next-intl/server"

type NotFoundContainerProps = { kind: "page" | "cart" }

export async function NotFoundContainer({ kind }: NotFoundContainerProps) {
  const t = await getTranslations("NotFound")

  return (
    <NotFoundMessage
      title={t(`${kind}.title`)}
      text={t(`${kind}.text`)}
      action={{ label: t("action"), href: "/store" }}
    />
  )
}
