export type DetailRow = {
  label: string
  value: string
}

type DetailListProps = {
  title: string
  rows: DetailRow[]
}

export function DetailList({ title, rows }: DetailListProps) {
  if (rows.length === 0) {
    return null
  }

  return (
    <section className="flex flex-col gap-3 border-t border-ink pt-5 md:pt-6">
      <h2 className="font-display text-display-m">{title}</h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[15px] leading-[22px]">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd className="m-0">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
