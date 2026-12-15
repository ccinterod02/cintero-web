import { clsx } from "clsx"
import { useId } from "react"

export type ColorOption = {
  id: string
  name: string
  hex: string
}

type ColorSwatchGroupProps = {
  label: string
  options: ColorOption[]
  value: string
  onChange: (id: string) => void
  className?: string
}

export function ColorSwatchGroup({
  label,
  options,
  value,
  onChange,
  className,
}: ColorSwatchGroupProps) {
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
              aria-label={option.name}
              className="peer sr-only"
            />
            <span
              data-swatch
              aria-hidden="true"
              style={{ backgroundColor: option.hex }}
              className="block h-11 w-11 rounded-full ring-1 ring-ink peer-checked:ring-2 peer-checked:ring-cobalt peer-checked:ring-offset-2 peer-checked:ring-offset-surface peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-cobalt"
            />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
