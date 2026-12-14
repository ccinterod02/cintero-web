import { Skeleton } from "@components/atoms/skeleton"
import type { ReactNode } from "react"

function Loading({
  className,
  children,
}: {
  className: string
  children: ReactNode
}) {
  return (
    <div aria-busy="true" className={className}>
      {children}
    </div>
  )
}

function ProductCardSkeleton() {
  return (
    <div data-skeleton="product-card" className="flex flex-col gap-2.5">
      <Skeleton className="aspect-[4/5] w-full rounded-lg" />
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-6 w-1/3" />
    </div>
  )
}

export function PageSkeleton() {
  return (
    <Loading className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pb-16 pt-6 md:px-6 md:pb-20 md:pt-14">
      <Skeleton className="h-10 w-2/3 md:h-[60px] md:w-1/2" />
      <Skeleton className="h-5 w-full max-w-[640px]" />
      <Skeleton className="h-5 w-5/6 max-w-[560px]" />
      <Skeleton className="h-5 w-2/3 max-w-[480px]" />
    </Loading>
  )
}

export function CatalogSkeleton({ products = 8 }: { products?: number }) {
  return (
    <Loading className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 md:px-6 md:pb-20 md:pt-14">
      <div className="flex flex-col gap-2 pb-4 md:pb-8">
        <Skeleton className="h-10 w-2/3 md:h-[60px] md:w-1/2" />
        <Skeleton className="h-5 w-24" />
      </div>
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-12">
        <div className="flex gap-2 md:w-48 md:flex-col md:gap-3">
          <Skeleton className="h-8 w-20 md:w-full" />
          <Skeleton className="h-8 w-24 md:w-3/4" />
          <Skeleton className="h-8 w-20 md:w-2/3" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
          <Skeleton className="h-8 w-40 self-end" />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 md:gap-x-6 md:gap-y-10 large:grid-cols-4">
            {Array.from({ length: products }, (_, index) => (
              <li key={index}>
                <ProductCardSkeleton />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Loading>
  )
}

export function ProductSkeleton() {
  return (
    <Loading className="mx-auto max-w-[1200px] px-4 pb-16 md:px-6 md:pb-20">
      <div className="py-3 md:py-5">
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="flex flex-col gap-6 pb-10 md:flex-row md:items-start md:gap-14 md:pb-16 md:pt-2">
        <div className="min-w-0 md:flex-1 md:basis-[480px]">
          <Skeleton className="aspect-[4/5] w-full rounded-lg" />
        </div>
        <div className="flex min-w-0 flex-col gap-4 md:flex-1 md:basis-[380px]">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-5/6" />
          <Skeleton className="mt-4 h-12 w-full rounded-full" />
        </div>
      </div>
    </Loading>
  )
}

export function CartSkeleton() {
  return (
    <Loading className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 md:px-6 md:pb-20 md:pt-14">
      <div className="flex flex-col gap-1 pb-4 md:pb-6">
        <Skeleton className="h-10 w-48 md:h-[60px] md:w-64" />
      </div>
      <div className="flex flex-col gap-8 md:flex-row md:items-start md:gap-12">
        <ul className="flex min-w-0 flex-1 flex-col gap-6">
          {Array.from({ length: 2 }, (_, index) => (
            <li key={index} data-skeleton="cart-line" className="flex gap-4">
              <Skeleton className="h-[150px] w-[120px] shrink-0 rounded-lg" />
              <div className="flex flex-1 flex-col gap-3">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-9 w-28" />
              </div>
            </li>
          ))}
        </ul>
        <div
          data-skeleton="cart-summary"
          className="flex w-full flex-col gap-4 rounded-lg border border-surface-sand bg-surface-raised p-5 md:max-w-[400px] md:flex-1 md:p-6"
        >
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
      </div>
    </Loading>
  )
}
