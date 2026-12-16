"use client"

import { Logo } from "@components/atoms/logo"
import { clsx } from "clsx"
import Link from "next/link"
import { useId, useState } from "react"

export type NavigationLink = {
  label: string
  href: string
  current?: boolean
}

export type HeaderProps = {
  homeHref: string
  navigationLabel: string
  menuLabel: string
  links: NavigationLink[]
  cart: {
    href: string
    label: string
    count: number
  }
}

export function Header({
  homeHref,
  navigationLabel,
  menuLabel,
  links,
  cart,
}: HeaderProps) {
  const [open, setOpen] = useState(false)
  const navigationId = useId()

  return (
    <header className="border-b border-ink bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-4 px-2 py-2 md:px-6 md:py-5">
        <button
          type="button"
          aria-label={menuLabel}
          aria-expanded={open}
          aria-controls={navigationId}
          onClick={() => setOpen((value) => !value)}
          className="ui-transition ui-press flex h-11 w-11 items-center justify-center text-ink hover:text-cobalt md:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>

        <Link
          href={homeHref}
          className="text-[22px] no-underline md:text-[30px]"
        >
          <Logo />
        </Link>

        <nav
          id={navigationId}
          aria-label={navigationLabel}
          className={clsx(
            "order-last w-full md:order-none md:flex md:w-auto",
            open ? "flex" : "hidden",
          )}
        >
          <ul className="flex w-full flex-col py-2 md:flex-row md:gap-7 md:py-0">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={link.current ? "page" : undefined}
                  className="ui-transition flex min-h-11 items-center px-2 font-medium no-underline hover:text-cobalt aria-[current=page]:underline aria-[current=page]:underline-offset-[6px] md:px-0"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <Link
          href={cart.href}
          aria-label={cart.label}
          className="ui-transition ui-press relative flex min-h-11 min-w-11 items-center justify-center gap-2 font-semibold no-underline hover:text-cobalt"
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
            <path d="M5 8h14l-1.5 11h-11z" />
            <path d="M9 8a3 3 0 0 1 6 0" />
          </svg>
          <span aria-hidden="true" className="hidden md:inline">
            {cart.label}
          </span>
          {cart.count > 0 && (
            <span
              data-cart-count
              aria-hidden="true"
              className="absolute right-0.5 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-cobalt px-1 text-[11px] font-semibold text-on-cobalt md:hidden"
            >
              {cart.count}
            </span>
          )}
        </Link>
      </div>
    </header>
  )
}
