"use client"

import type { MockCartItem } from "@modules/custom-printing/types"
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react"

type MockCartContextValue = {
  items: MockCartItem[]
  itemCount: number
  addItem: (item: Omit<MockCartItem, "id">) => MockCartItem
  updateQuantity: (id: string, quantity: number) => void
  removeItem: (id: string) => void
  clear: () => void
}

const MockCartContext = createContext<MockCartContextValue | null>(null)

function createItemId() {
  return `mock-print-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function roundMoney(amount: number) {
  return Math.round(amount * 100) / 100
}

function clampCartQuantity(value: number) {
  if (!Number.isFinite(value)) {
    return 1
  }

  return Math.max(1, Math.floor(value))
}

export function MockCartProvider({
  children,
}: {
  children?: React.ReactNode
}) {
  const [items, setItems] = useState<MockCartItem[]>([])

  const addItem = useCallback((item: Omit<MockCartItem, "id">) => {
    const next: MockCartItem = {
      ...item,
      id: createItemId(),
      configuration: { ...item.configuration },
    }

    setItems((prev) => [...prev, next])
    return next
  }, [])

  const updateQuantity = useCallback((id: string, quantity: number) => {
    const nextQuantity = clampCartQuantity(quantity)

    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) {
          return item
        }

        return {
          ...item,
          totalPrice: roundMoney(item.unitPrice * nextQuantity),
          configuration: {
            ...item.configuration,
            quantity: nextQuantity,
          },
        }
      })
    )
  }, [])

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const clear = useCallback(() => {
    setItems([])
  }, [])

  const value = useMemo<MockCartContextValue>(
    () => ({
      items,
      itemCount: items.length,
      addItem,
      updateQuantity,
      removeItem,
      clear,
    }),
    [items, addItem, updateQuantity, removeItem, clear]
  )

  return (
    <MockCartContext.Provider value={value}>{children}</MockCartContext.Provider>
  )
}

export function useMockCart() {
  const context = useContext(MockCartContext)

  if (context === null) {
    throw new Error("useMockCart must be used within a MockCartProvider")
  }

  return context
}
