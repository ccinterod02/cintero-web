"use client"

import { Header, type HeaderProps } from "@components/organisms/header"
import { markCurrentLink } from "@modules/layout/lib/navigation"
import { usePathname } from "next/navigation"

export function CurrentLinkHeader({ links, ...props }: HeaderProps) {
  const pathname = usePathname()

  return <Header {...props} links={markCurrentLink(links, pathname)} />
}
