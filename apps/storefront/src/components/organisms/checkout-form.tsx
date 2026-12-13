import { Button } from "@components/atoms/button"
import { TextField } from "@components/atoms/text-field"
import Link from "next/link"
import type { FormEventHandler } from "react"

type FieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string
}

export type CheckoutFormProps = {
  legend: string
  fields: { email: FieldProps; name: FieldProps; phone: FieldProps }
  note: string
  privacy: {
    checked: boolean
    onChange: (checked: boolean) => void
    labelStart: string
    linkLabel: string
    href: string
    labelEnd: string
    error?: string
  }
  submit: { label: string; pending: boolean }
  errorMessage?: string
  onSubmit: FormEventHandler<HTMLFormElement>
}

function Field({
  type,
  autoComplete,
  field,
}: {
  type: string
  autoComplete: string
  field: FieldProps
}) {
  const { onChange, ...props } = field

  return (
    <TextField
      {...props}
      type={type}
      autoComplete={autoComplete}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

export function CheckoutForm({
  legend,
  fields,
  note,
  privacy,
  submit,
  errorMessage,
  onSubmit,
}: CheckoutFormProps) {
  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-8">
      <fieldset className="m-0 flex flex-col gap-4 border-0 p-0 md:gap-5">
        <legend className="mb-4 p-0 font-display text-display-m">
          {legend}
        </legend>
        <Field type="email" autoComplete="email" field={fields.email} />
        <div className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(220px,1fr))] md:gap-5">
          <Field type="text" autoComplete="name" field={fields.name} />
          <Field type="tel" autoComplete="tel" field={fields.phone} />
        </div>
      </fieldset>
      <p className="rounded-lg bg-surface-sand p-4 text-[15px] leading-[22px] md:px-5 md:text-base md:leading-6">
        {note}
      </p>
      <div className="flex flex-col gap-1">
        <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-[22px]">
          <input
            type="checkbox"
            required
            checked={privacy.checked}
            onChange={(event) => privacy.onChange(event.target.checked)}
            aria-invalid={privacy.error ? true : undefined}
            className="mt-px h-5 w-5 shrink-0 accent-cobalt"
          />
          <span>
            {privacy.labelStart}
            <Link href={privacy.href} className="underline hover:text-cobalt">
              {privacy.linkLabel}
            </Link>
            {privacy.labelEnd}
          </span>
        </label>
        {privacy.error && (
          <p className="text-sm text-danger">{privacy.error}</p>
        )}
      </div>
      {errorMessage && (
        <p role="alert" className="text-sm text-danger">
          {errorMessage}
        </p>
      )}
      <Button
        type="submit"
        disabled={submit.pending}
        className="w-full md:w-auto md:self-start md:px-10"
      >
        {submit.label}
      </Button>
    </form>
  )
}
