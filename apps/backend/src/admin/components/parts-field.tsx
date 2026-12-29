import { Trash } from "@medusajs/icons"
import { Button, IconButton, Input, Text } from "@medusajs/ui"
import { useRef } from "react"
import { useTranslation } from "react-i18next"
import type { PartRow } from "../lib/model-form"

type Props = {
  parts: PartRow[]
  onAdd: (files: File[]) => void
  onRename: (id: string, material: string) => void
  onRemove: (id: string) => void
}

const stateOf = ({ file, failed }: PartRow) => {
  if (failed) return "uploadFailed"
  return file ? "uploaded" : "uploading"
}

export const PartsField = ({ parts, onAdd, onRename, onRemove }: Props) => {
  const { t } = useTranslation()
  const picker = useRef<HTMLInputElement>(null)

  return (
    <div className="flex flex-col gap-y-3">
      {parts.map((part) => (
        <div
          key={part.id}
          className="grid grid-cols-[1fr_auto] items-center gap-x-3"
        >
          <div className="flex flex-col gap-y-1">
            <Input
              aria-label={`${t("productModel.partName")}: ${part.fileName}`}
              value={part.material}
              onChange={(event) => onRename(part.id, event.target.value)}
            />
            <Text
              size="xsmall"
              className={part.failed ? "text-ui-fg-error" : "text-ui-fg-subtle"}
            >
              {part.fileName} · {t(`productModel.${stateOf(part)}`)}
            </Text>
          </div>
          <IconButton
            type="button"
            variant="transparent"
            aria-label={`${t("productModel.remove")} ${part.fileName}`}
            onClick={() => onRemove(part.id)}
          >
            <Trash />
          </IconButton>
        </div>
      ))}
      <input
        ref={picker}
        type="file"
        accept=".stl"
        multiple
        hidden
        aria-label={t("productModel.files")}
        onChange={(event) => {
          onAdd([...(event.target.files ?? [])])
          event.target.value = ""
        }}
      />
      <Button
        type="button"
        size="small"
        variant="secondary"
        className="self-start"
        onClick={() => picker.current?.click()}
      >
        {t("productModel.addFiles")}
      </Button>
    </div>
  )
}
