import { Trash } from "@medusajs/icons"
import { Button, IconButton, Label, Select, clx } from "@medusajs/ui"
import { useTranslation } from "react-i18next"
import { newId, type Color, type ColorRow } from "../lib/model-form"
import { ColorDot } from "./color-dot"

type GridProps = {
  palette: Color[]
  ticked: string[]
  onChange: (ticked: string[]) => void
}

export const ColorGrid = ({ palette, ticked, onChange }: GridProps) => (
  <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
    {palette.map(({ slug, name, hex }) => {
      const chosen = ticked.includes(slug)
      return (
        <button
          key={slug}
          type="button"
          aria-pressed={chosen}
          onClick={() =>
            onChange(
              chosen
                ? ticked.filter((other) => other !== slug)
                : [...ticked, slug],
            )
          }
          className={clx(
            "txt-compact-small flex items-center gap-x-2 rounded-md border px-3 py-2 text-left",
            chosen
              ? "border-ui-border-interactive bg-ui-bg-highlight"
              : "border-ui-border-base bg-ui-bg-field hover:bg-ui-bg-field-hover",
          )}
        >
          <ColorDot hex={hex} />
          {name}
        </button>
      )
    })}
  </div>
)

type RowsProps = {
  palette: Color[]
  materials: string[]
  rows: ColorRow[]
  onChange: (rows: ColorRow[]) => void
}

export const CombinationRows = ({
  palette,
  materials,
  rows,
  onChange,
}: RowsProps) => {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-y-3">
      {rows.map((row, index) => (
        <div key={row.id} className="flex items-end gap-x-3">
          <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-3">
            {materials.map((material) => (
              <div key={material} className="flex flex-col gap-y-1">
                <Label size="xsmall">{material}</Label>
                <Select
                  value={row.colors[material] ?? ""}
                  onValueChange={(slug) =>
                    onChange(
                      rows.map((other) =>
                        other.id === row.id
                          ? {
                              ...other,
                              colors: { ...other.colors, [material]: slug },
                            }
                          : other,
                      ),
                    )
                  }
                >
                  <Select.Trigger aria-label={`${material} ${index + 1}`}>
                    <Select.Value placeholder={t("productModel.chooseColor")} />
                  </Select.Trigger>
                  <Select.Content>
                    {palette.map(({ slug, name, hex }) => (
                      <Select.Item key={slug} value={slug}>
                        <span className="flex items-center gap-x-2">
                          <ColorDot hex={hex} />
                          {name}
                        </span>
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
            ))}
          </div>
          <IconButton
            type="button"
            variant="transparent"
            disabled={rows.length === 1}
            aria-label={`${t("productModel.remove")} ${index + 1}`}
            onClick={() => onChange(rows.filter(({ id }) => id !== row.id))}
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
        onClick={() => onChange([...rows, { id: newId(), colors: {} }])}
      >
        {t("productModel.addCombination")}
      </Button>
    </div>
  )
}
