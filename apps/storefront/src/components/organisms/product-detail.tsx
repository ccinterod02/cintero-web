import {
  Breadcrumb,
  type BreadcrumbProps,
} from "@components/molecules/breadcrumb"
import type { ReactNode } from "react"

type ProductDetailProps = {
  breadcrumb: BreadcrumbProps
  gallery: ReactNode
  related?: ReactNode
  children: ReactNode
}

export function ProductDetail({
  breadcrumb,
  gallery,
  related,
  children,
}: ProductDetailProps) {
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-16 md:px-6 md:pb-20">
      <div className="py-3 md:py-5">
        <Breadcrumb {...breadcrumb} />
      </div>
      <div className="flex flex-col gap-6 pb-10 md:flex-row md:items-start md:gap-14 md:pb-16 md:pt-2">
        <div className="min-w-0 md:flex-1 md:basis-[480px]">{gallery}</div>
        <div className="min-w-0 md:flex-1 md:basis-[380px]">{children}</div>
      </div>
      {related}
    </div>
  )
}
