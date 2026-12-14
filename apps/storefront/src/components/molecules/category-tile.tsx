import { clsx } from "clsx"
import Link from "next/link"

type Tone = "sand" | "rose" | "ink"

const toneClasses: Record<Tone, string> = {
  sand: "bg-surface-sand text-ink",
  rose: "bg-rose text-ink",
  ink: "bg-ink text-surface",
}

type CategoryTileProps = {
  href: string
  title: string
  actionLabel: string
  tone?: Tone
}

export function CategoryTile({
  href,
  title,
  actionLabel,
  tone = "sand",
}: CategoryTileProps) {
  return (
    <Link
      href={href}
      className={clsx(
        "flex min-h-[150px] flex-col justify-between rounded-lg p-6 no-underline hover:text-inherit hover:opacity-90",
        toneClasses[tone],
      )}
    >
      <span className="font-display text-[30px] font-semibold leading-tight">
        {title}
      </span>
      <span className="text-[15px] font-semibold">{actionLabel}</span>
    </Link>
  )
}
