type NoteListProps = {
  label: string
  items: string[]
}

export function NoteList({ label, items }: NoteListProps) {
  return (
    <ul
      aria-label={label}
      className="flex list-none flex-col gap-2 p-0 text-[15px] leading-[22px]"
    >
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="mt-px h-5 w-5 shrink-0 text-petrol"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="m4 10.5 4 4 8-9" />
          </svg>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}
