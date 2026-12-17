"use client"

import type { HttpTypes } from "@medusajs/types"
import {
  defaultSelection,
  type Selection,
} from "@modules/products/lib/product-view"
import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react"

type SelectionState = [Selection, Dispatch<SetStateAction<Selection>>]

const SelectionContext = createContext<SelectionState | null>(null)

type ProductSelectionProviderProps = {
  product: HttpTypes.StoreProduct
  children: ReactNode
}

export function ProductSelectionProvider({
  product,
  children,
}: ProductSelectionProviderProps) {
  const state = useState<Selection>(() => defaultSelection(product))

  return (
    <SelectionContext.Provider value={state}>
      {children}
    </SelectionContext.Provider>
  )
}

export function useProductSelection(
  product: HttpTypes.StoreProduct,
): SelectionState {
  const shared = useContext(SelectionContext)
  const local = useState<Selection>(() => defaultSelection(product))

  return shared ?? local
}
