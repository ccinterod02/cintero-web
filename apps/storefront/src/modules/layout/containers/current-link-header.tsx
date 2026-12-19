"use client"

import { Header, type HeaderProps } from "@components/organisms/header"
import { retrieveCart } from "@lib/data/cart"
import { CART_UPDATED_EVENT } from "@lib/util/cart-events"
import { countCartItems, markCurrentLink } from "@modules/layout/lib/navigation"
import { useTranslations } from "next-intl"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

export function CurrentLinkHeader({ links, cart, ...props }: HeaderProps) {
  const pathname = usePathname()
  const t = useTranslations("Layout")
  const [liveCount, setLiveCount] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    const load = () => {
      retrieveCart()
        .then((current) => {
          if (active) {
            setLiveCount(countCartItems(current))
          }
        })
        .catch(() => {})
    }

    load()
    window.addEventListener(CART_UPDATED_EVENT, load)
    return () => {
      active = false
      window.removeEventListener(CART_UPDATED_EVENT, load)
    }
  }, [])

  return (
    <Header
      {...props}
      links={markCurrentLink(links, pathname)}
      cart={
        liveCount === null
          ? cart
          : {
              ...cart,
              count: liveCount,
              label: t("cart", { count: liveCount }),
            }
      }
    />
  )
}
