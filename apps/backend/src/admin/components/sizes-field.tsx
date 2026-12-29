import { Trash } from "@medusajs/icons"
import { Button, IconButton, Input, Label } from "@medusajs/ui"
import { useTranslation } from "react-i18next"
import { newId, type SizeRow } from "../lib/model-form"

type Props = { sizes: SizeRow[]; onChange: (sizes: SizeRow[]) => void }

const COLUMNS = ["height", "price"] as const

export const SizesField = ({ sizes, onChange }: Props) => {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-y-3">
      {sizes.map((size, index) => (
        <div key={size.id} className="flex items-end gap-x-3">
          {COLUMNS.map((column) => (
            <div key={column} className="flex flex-1 flex-col gap-y-1">
              <Label size="xsmall" htmlFor={`${size.id}-${column}`}>
                {t(`productModel.${column}`)}
              </Label>
              <Input
                id={`${size.id}-${column}`}
                inputMode="decimal"
                value={size[column]}
                onChange={(event) =>
                  onChange(
                    sizes.map((other) =>
                      other.id === size.id
                        ? { ...other, [column]: event.target.value }
                        : other,
                    ),
                  )
                }
              />
            </div>
          ))}
          <IconButton
            type="button"
            variant="transparent"
            disabled={sizes.length === 1}
            aria-label={`${t("productModel.remove")} ${index + 1}`}
            onClick={() => onChange(sizes.filter(({ id }) => id !== size.id))}
          >
            <Trash />
          </IconButton>
        </div>
      ))}
      <Button
        type="button"
        size="small"
        variant="secondary"
        className="self-start"
        onClick={() =>
          onChange([...sizes, { id: newId(), height: "", price: "" }])
        }
      >
        {t("productModel.addSize")}
      </Button>
    </div>
  )
}
