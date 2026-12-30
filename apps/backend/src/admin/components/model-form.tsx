import {
  Button,
  FocusModal,
  Heading,
  Hint,
  Input,
  Label,
  Switch,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { useNavigate } from "react-router-dom"
import {
  emptyForm,
  materialsOf,
  newId,
  partNameFromFile,
  problemsOf,
  toRequest,
  type ModelForm as Form,
  type PartRow,
  type Problem,
} from "../lib/model-form"
import {
  createProductModel,
  getPalette,
  uploadPart,
} from "../lib/product-models-api"
import { ColorGrid, CombinationRows } from "./colors-field"
import { LoadFailed } from "./load-failed"
import { PartsField } from "./parts-field"
import { SizesField } from "./sizes-field"

type SectionProps = {
  title: string
  hint?: string
  problems: Problem[]
  children: ReactNode
}

const Section = ({ title, hint, problems, children }: SectionProps) => {
  const { t } = useTranslation()

  return (
    <section className="flex flex-col gap-y-3">
      <div>
        <Heading level="h2">{title}</Heading>
        {hint && (
          <Text size="small" className="text-ui-fg-subtle">
            {hint}
          </Text>
        )}
      </div>
      {children}
      {problems.map((problem) => (
        <Hint key={problem} variant="error">
          {t(`productModel.problems.${problem}`)}
        </Hint>
      ))}
    </section>
  )
}

export const ModelForm = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [form, setForm] = useState<Form>(emptyForm)
  const [checked, setChecked] = useState(false)
  const {
    data: palette = [],
    isError: paletteFailed,
    refetch: loadPalette,
  } = useQuery({
    queryKey: ["product-model-palette"],
    queryFn: getPalette,
  })
  const creation = useMutation({
    mutationFn: createProductModel,
    onSuccess: ({ product_id }) => {
      toast.success(t("productModel.created"))
      void navigate(`/products/${product_id}`)
    },
    onError: (error) =>
      toast.error(t("productModel.failed"), { description: error.message }),
  })

  const change = (changes: Partial<Form>) =>
    setForm((current) => ({ ...current, ...changes }))

  const changePart = (id: string, changes: Partial<PartRow>) =>
    setForm((current) => ({
      ...current,
      parts: current.parts.map((part) =>
        part.id === id ? { ...part, ...changes } : part,
      ),
    }))

  const addFiles = (files: File[]) => {
    const added = files.map((file) => ({ id: newId(), content: file }))
    setForm((current) => ({
      ...current,
      parts: [
        ...current.parts,
        ...added.map(({ id, content }) => ({
          id,
          fileName: content.name,
          material: partNameFromFile(content.name),
          file: null,
          failed: false,
        })),
      ],
    }))
    for (const { id, content } of added) {
      uploadPart(content).then(
        (file) => changePart(id, { file }),
        () => changePart(id, { failed: true }),
      )
    }
  }

  const problems = problemsOf(form)
  const shown = (...names: Problem[]) =>
    checked ? names.filter((name) => problems.includes(name)) : []
  const materials = materialsOf(form)
  const single = materials.length === 1
  const combinations = single ? form.ticked.length : form.rows.length
  const colors = form.parts.length > 0 ? combinations : 0
  const save = () => {
    setChecked(true)
    if (problems.length === 0) creation.mutate(toRequest(form, palette))
  }

  return (
    <>
      <FocusModal.Header>
        <FocusModal.Title asChild>
          <Heading className="sr-only">{t("productModel.open")}</Heading>
        </FocusModal.Title>
      </FocusModal.Header>
      <FocusModal.Body className="overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[720px] flex-col gap-y-10 px-6 py-12">
          <div>
            <Heading>{t("productModel.open")}</Heading>
            <FocusModal.Description className="txt-small text-ui-fg-subtle">
              {t("productModel.description")}
            </FocusModal.Description>
          </div>
          <Section title={t("productModel.title")} problems={shown("title")}>
            <Input
              aria-label={t("productModel.title")}
              value={form.title}
              onChange={(event) => change({ title: event.target.value })}
            />
          </Section>
          <Section
            title={t("productModel.files")}
            hint={t("productModel.filesHint")}
            problems={shown("parts", "uploading", "partName")}
          >
            <PartsField
              parts={form.parts}
              onAdd={addFiles}
              onRename={(id, material) => changePart(id, { material })}
              onRemove={(id) =>
                change({ parts: form.parts.filter((part) => part.id !== id) })
              }
            />
          </Section>
          {form.parts.length > 0 && (
            <Section
              title={t("productModel.colors")}
              hint={t(
                single
                  ? "productModel.colorsHint"
                  : "productModel.combinationsHint",
              )}
              problems={shown("colors", "repeatedColors")}
            >
              {paletteFailed && (
                <LoadFailed
                  message={t("productModel.colorsFailed")}
                  onRetry={loadPalette}
                />
              )}
              {single ? (
                <ColorGrid
                  palette={palette}
                  ticked={form.ticked}
                  onChange={(ticked) => change({ ticked })}
                />
              ) : (
                <CombinationRows
                  palette={palette}
                  materials={materials}
                  rows={form.rows}
                  onChange={(rows) => change({ rows })}
                />
              )}
            </Section>
          )}
          <Section
            title={t("productModel.sizes")}
            problems={shown("sizes", "repeatedSizes", "sizeLimits")}
          >
            <SizesField
              sizes={form.sizes}
              onChange={(sizes) => change({ sizes })}
            />
          </Section>
          <div className="flex items-center gap-x-3">
            <Switch
              id="product-model-viewer"
              checked={form.viewer}
              onCheckedChange={(viewer) => change({ viewer })}
            />
            <Label htmlFor="product-model-viewer">
              {t("productModel.viewer")}
            </Label>
          </div>
        </div>
      </FocusModal.Body>
      <FocusModal.Footer>
        <Text size="small" className="text-ui-fg-subtle mr-auto">
          {t("productModel.summary", {
            variants: colors * form.sizes.length,
            photos: colors * 3,
          })}
        </Text>
        <FocusModal.Close asChild>
          <Button size="small" variant="secondary">
            {t("productModel.cancel")}
          </Button>
        </FocusModal.Close>
        <Button size="small" isLoading={creation.isPending} onClick={save}>
          {t("productModel.create")}
        </Button>
      </FocusModal.Footer>
    </>
  )
}
