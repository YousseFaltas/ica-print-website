"use client"

import type { IcaProductDetails, IcaVariant } from "@lib/data/ica-catalog"

// Matches MAX_LINE_ITEM_QUANTITY in @lib/util/server-cart, which is server-only.
const MAX_LINE_ITEM_QUANTITY = 100
import { HttpTypes } from "@medusajs/types"
import { usePathname, useRouter } from "next/navigation"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"

type IcaSelectionValue = {
  product: HttpTypes.StoreProduct
  details: IcaProductDetails | null
  combinations: IcaVariant[]
  selectedId: string | null
  selectedCombination: IcaVariant | null
  selectedVariant: HttpTypes.StoreProductVariant | null
  selectCombination: (variantId: string) => void
  quantity: number
  setQuantity: (quantity: number) => void
  maxQuantity: number
  lowestPurchasablePrice: number | null
  hasPurchasableCombination: boolean
  isAdding: boolean
  setIsAdding: (value: boolean) => void
  addStatus: "idle" | "added" | "error"
  setAddStatus: (value: "idle" | "added" | "error") => void
}

const IcaSelectionContext = createContext<IcaSelectionValue | null>(null)

export function quantityLimit(combination: IcaVariant | null): number {
  if (!combination) {
    return MAX_LINE_ITEM_QUANTITY
  }

  const availability = combination.availability
  if (!availability.purchasable) {
    return 1
  }

  if (availability.mode === "ready_to_ship") {
    const stock = availability.available_stock ?? availability.max_quantity ?? 1
    return Math.max(1, Math.min(stock, MAX_LINE_ITEM_QUANTITY))
  }

  if (availability.max_quantity && availability.max_quantity > 0) {
    return Math.min(availability.max_quantity, MAX_LINE_ITEM_QUANTITY)
  }

  return MAX_LINE_ITEM_QUANTITY
}

function initialSelection(
  combinations: IcaVariant[],
  requestedId?: string | null
) {
  if (combinations.length === 1) {
    return combinations[0].variant_id
  }

  if (
    requestedId &&
    combinations.some((combination) => combination.variant_id === requestedId)
  ) {
    return requestedId
  }

  return null
}

export function IcaSelectionProvider({
  product,
  details,
  initialVariantId,
  children,
}: {
  product: HttpTypes.StoreProduct
  details: IcaProductDetails | null
  initialVariantId?: string | null
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()

  const combinations = useMemo<IcaVariant[]>(() => {
    if (details?.variants?.length) {
      return details.variants
    }

    return (product.variants ?? []).map((variant) => {
      const stock = variant.inventory_quantity ?? 0
      const purchasable =
        !variant.manage_inventory || variant.allow_backorder || stock > 0
      return {
        variant_id: variant.id,
        combination_name: variant.title ?? "",
        combination_name_ar: null,
        is_multicolor: false,
        swatch_colors: [],
        regions: [],
        availability: {
          mode: variant.manage_inventory ? "ready_to_ship" : "made_to_order",
          is_paused: false,
          purchasable,
          reason: purchasable ? null : "out_of_stock",
          available_stock: variant.manage_inventory ? stock : null,
          max_quantity: variant.manage_inventory ? stock : null,
          prep_min_days: null,
          prep_max_days: null,
        },
      }
    })
  }, [details, product.variants])

  const [selectedId, setSelectedId] = useState<string | null>(() =>
    initialSelection(combinations, initialVariantId)
  )
  const [quantityState, setQuantityState] = useState(1)
  const [isAdding, setIsAdding] = useState(false)
  const [addStatus, setAddStatus] = useState<"idle" | "added" | "error">("idle")

  const selectedCombination =
    combinations.find((combination) => combination.variant_id === selectedId) ??
    null
  const selectedVariant =
    product.variants?.find((variant) => variant.id === selectedId) ?? null
  const maxQuantity = quantityLimit(selectedCombination)

  const setQuantity = useCallback(
    (next: number) => {
      const value = Number.isFinite(next) ? Math.floor(next) : 1
      setQuantityState(Math.min(Math.max(value, 1), maxQuantity))
    },
    [maxQuantity]
  )

  const quantity = Math.min(Math.max(quantityState, 1), maxQuantity)

  const updateUrl = useCallback(
    (variantId: string | null) => {
      const params = new URLSearchParams(window.location.search)
      if (variantId) {
        params.set("v_id", variantId)
      } else {
        params.delete("v_id")
      }
      const query = params.toString()
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      })
    },
    [pathname, router]
  )

  const selectCombination = useCallback(
    (variantId: string) => {
      const combination = combinations.find(
        (item) => item.variant_id === variantId
      )
      if (!combination || !combination.availability.purchasable) {
        return
      }
      setSelectedId(variantId)
      setQuantityState(1)
      setAddStatus("idle")
      updateUrl(variantId)
    },
    [combinations, updateUrl]
  )

  useEffect(() => {
    const onPopState = () => {
      const requested = new URLSearchParams(window.location.search).get("v_id")
      setSelectedId(initialSelection(combinations, requested))
      setQuantityState(1)
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [combinations])

  const purchasablePrices = combinations
    .filter((combination) => combination.availability.purchasable)
    .map(
      (combination) =>
        product.variants?.find(
          (variant) => variant.id === combination.variant_id
        )?.calculated_price?.calculated_amount
    )
    .filter((amount): amount is number => typeof amount === "number")

  const allPrices = combinations
    .map(
      (combination) =>
        product.variants?.find(
          (variant) => variant.id === combination.variant_id
        )?.calculated_price?.calculated_amount
    )
    .filter((amount): amount is number => typeof amount === "number")

  const pricePool = purchasablePrices.length ? purchasablePrices : allPrices

  const value: IcaSelectionValue = {
    product,
    details,
    combinations,
    selectedId,
    selectedCombination,
    selectedVariant,
    selectCombination,
    quantity,
    setQuantity,
    maxQuantity,
    lowestPurchasablePrice: pricePool.length ? Math.min(...pricePool) : null,
    hasPurchasableCombination: combinations.some(
      (combination) => combination.availability.purchasable
    ),
    isAdding,
    setIsAdding,
    addStatus,
    setAddStatus,
  }

  return (
    <IcaSelectionContext.Provider value={value}>
      {children}
    </IcaSelectionContext.Provider>
  )
}

export function useIcaSelection() {
  const context = useContext(IcaSelectionContext)
  if (!context) {
    throw new Error("useIcaSelection must be used inside IcaSelectionProvider")
  }
  return context
}
