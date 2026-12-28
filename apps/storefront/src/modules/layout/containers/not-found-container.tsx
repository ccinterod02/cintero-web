import { ButtonLink } from "@components/atoms/button"
import { MessagePage } from "@components/organisms/message-page"
import { getTranslations } from "next-intl/server"

type NotFoundContainerProps = { kind: "page" | "cart" }

export async function NotFoundContainer({ kind }: NotFoundContainerProps) {
  const t = await getTranslations("NotFound")

  return (
    <MessagePage title={t(`${kind}.title`)} text={t(`${kind}.text`)}>
      <ButtonLink href="/store">{t("action")}</ButtonLink>
    </MessagePage>
  )
}
