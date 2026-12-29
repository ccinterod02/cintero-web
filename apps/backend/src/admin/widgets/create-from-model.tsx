import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, FocusModal, Text } from "@medusajs/ui"
import { useTranslation } from "react-i18next"
import { ModelForm } from "../components/model-form"

const CreateFromModel = () => {
  const { t } = useTranslation()

  return (
    <Container className="flex items-center justify-between gap-x-4 px-6 py-4">
      <div>
        <Text size="small" weight="plus">
          {t("productModel.entry")}
        </Text>
        <Text size="small" className="text-ui-fg-subtle">
          {t("productModel.entryHint")}
        </Text>
      </div>
      <FocusModal>
        <FocusModal.Trigger asChild>
          <Button size="small" variant="secondary">
            {t("productModel.open")}
          </Button>
        </FocusModal.Trigger>
        <FocusModal.Content>
          <ModelForm />
        </FocusModal.Content>
      </FocusModal>
    </Container>
  )
}

export const config = defineWidgetConfig({
  id: "create-from-model",
  zone: "product.list",
})

export default CreateFromModel
