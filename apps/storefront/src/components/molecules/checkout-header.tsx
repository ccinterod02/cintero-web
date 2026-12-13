import { Logo } from "@components/atoms/logo"
import Link from "next/link"

export type CheckoutHeaderProps = {
  backLink: { label: string; href: string }
  home: { label: string; href: string }
}

export function CheckoutHeader({ backLink, home }: CheckoutHeaderProps) {
  return (
    <header className="border-b border-ink">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-2 py-2 md:px-6 md:py-5">
        <Link
          href={backLink.href}
          aria-label={backLink.label}
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 text-[15px] font-semibold no-underline hover:text-cobalt md:justify-start"
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
          <span className="hidden md:inline">{backLink.label}</span>
        </Link>
        <Link
          href={home.href}
          aria-label={home.label}
          className="text-[22px] no-underline md:text-[30px]"
        >
          <Logo />
        </Link>
        <span className="w-11 md:w-[150px]" aria-hidden="true" />
      </div>
    </header>
  )
}
