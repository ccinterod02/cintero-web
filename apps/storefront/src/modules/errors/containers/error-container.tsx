"use client"

import { Button } from "@components/atoms/button"
import { MessagePage } from "@components/organisms/message-page"
import { useTranslations } from "next-intl"
import { useEffect } from "react"
import { reportError } from "../lib/reporting"

type ErrorContainerProps = {
  error: Error & { digest?: string }
  retry: () => void
}

export function ErrorContainer({ error, retry }: ErrorContainerProps) {
  const t = useTranslations("Error")

  useEffect(() => {
    if (!error.digest) {
      reportError(error)
    }
  }, [error])

  return (
    <MessagePage title={t("title")} text={t("text")}>
      <Button onClick={retry}>{t("action")}</Button>
    </MessagePage>
  )
}
