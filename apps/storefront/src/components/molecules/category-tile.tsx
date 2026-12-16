import { clsx } from "clsx"
import Image from "next/image"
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
  image?: { src: string; alt: string }
}

export function CategoryTile({
  href,
  title,
  actionLabel,
  tone = "sand",
  image,
}: CategoryTileProps) {
  return (
    <Link
      href={href}
      className={clsx(
        "group ui-transition ui-press relative flex min-h-[150px] flex-col overflow-hidden rounded-lg p-6 no-underline hover:text-inherit",
        image
          ? "min-h-[220px] justify-end gap-1 bg-ink text-surface"
          : clsx("justify-between", toneClasses[tone]),
      )}
    >
      {image && (
        <>
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="(min-width: 768px) 33vw, 100vw"
            className="ui-image-zoom object-cover"
          />
          <span
            aria-hidden
            className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/35 to-transparent"
          />
        </>
      )}
      <span className="relative font-display text-[30px] font-semibold leading-tight">
        {title}
      </span>
      <span className="relative text-[15px] font-semibold">{actionLabel}</span>
    </Link>
  )
}
