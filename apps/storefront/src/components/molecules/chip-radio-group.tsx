import { clsx } from "clsx"
import { useId } from "react"

export type ChipOption = {
  id: string
  name: string
}

type ChipRadioGroupProps = {
  label: string
  options: ChipOption[]
  value: string
  onChange: (id: string) => void
  className?: string
}

export function ChipRadioGroup({
  label,
  options,
  value,
  onChange,
  className,
}: ChipRadioGroupProps) {
  const groupName = useId()
  const selected = options.find((option) => option.id === value)

  return (
    <fieldset className={clsx("flex flex-col", className)}>
      <legend className="mb-2 text-[15px] font-semibold">
        {label}: <span className="font-normal">{selected?.name}</span>
      </legend>
      <div className="flex flex-wrap gap-3">
        {options.map((option) => (
          <label key={option.id} className="cursor-pointer">
            <input
              type="radio"
              name={groupName}
              value={option.id}
              checked={option.id === value}
              onChange={() => onChange(option.id)}
              className="peer sr-only"
            />
            <span className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-ink bg-surface-raised px-4 text-[15px] font-semibold text-ink peer-checked:border-cobalt peer-checked:bg-cobalt peer-checked:text-on-cobalt peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cobalt">
              {option.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
