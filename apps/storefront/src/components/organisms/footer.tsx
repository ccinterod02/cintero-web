import { Logo } from "@components/atoms/logo"
import Link from "next/link"
import type { NavigationLink } from "./header"

type FooterProps = {
  navigationLabel: string
  links: NavigationLink[]
}

export function Footer({ navigationLabel, links }: FooterProps) {
  return (
    <footer className="border-t border-ink">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-8 md:flex-row md:flex-wrap md:items-center md:justify-between md:px-6 md:py-10">
        <Logo className="text-[22px] md:text-2xl" />
        <nav aria-label={navigationLabel}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="ui-transition inline-flex min-h-11 items-center text-[15px] font-medium underline hover:text-cobalt"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
