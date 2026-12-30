import { Button, Hint } from "@medusajs/ui"
import { useTranslation } from "react-i18next"

type LoadFailedProps = { message: string; onRetry: () => unknown }

export const LoadFailed = ({ message, onRetry }: LoadFailedProps) => {
  const { t } = useTranslation()

  return (
    <div className="flex items-center gap-x-3">
      <Hint variant="error">{message}</Hint>
      <Button size="small" variant="secondary" onClick={() => void onRetry()}>
        {t("productModel.state.retry")}
      </Button>
    </div>
  )
}
