"use client"

import {
  acceptIcaCartPrices,
  getIcaCartReview,
  IcaCartReview,
  IcaCartReviewLine,
} from "@lib/data/ica-cart-review"
import { CART_UPDATED_EVENT } from "@lib/util/cart-events"
import { usePathname, useRouter } from "next/navigation"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react"

type ReviewContextValue = {
  review: IcaCartReview | null
  loaded: boolean
  lineFor: (lineItemId: string) => IcaCartReviewLine | undefined
  refresh: () => void
  acceptPrices: () => Promise<void>
  accepting: boolean
}

const ReviewContext = createContext<ReviewContextValue>({
  review: null,
  loaded: false,
  lineFor: () => undefined,
  refresh: () => {},
  acceptPrices: async () => {},
  accepting: false,
})

export function IcaCartReviewProvider({
  children,
  initialReview = null,
}: {
  children: React.ReactNode
  initialReview?: IcaCartReview | null
}) {
  const [review, setReview] = useState<IcaCartReview | null>(initialReview)
  const [loaded, setLoaded] = useState(Boolean(initialReview))
  const [accepting, startAccepting] = useTransition()
  const pathname = usePathname()
  const router = useRouter()

  const refresh = useCallback(() => {
    getIcaCartReview()
      .then((next) => {
        setReview(next)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh, pathname])

  useEffect(() => {
    window.addEventListener(CART_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(CART_UPDATED_EVENT, refresh)
  }, [refresh])

  const acceptPrices = useCallback(async () => {
    await new Promise<void>((resolve) => {
      startAccepting(async () => {
        const next = await acceptIcaCartPrices()
        if (next) {
          setReview(next)
        }
        router.refresh()
        resolve()
      })
    })
  }, [router])

  const value = useMemo<ReviewContextValue>(() => {
    const byId = new Map(
      (review?.lines ?? []).map((line) => [line.line_item_id, line])
    )
    return {
      review,
      loaded,
      lineFor: (lineItemId: string) => byId.get(lineItemId),
      refresh,
      acceptPrices,
      accepting,
    }
  }, [review, loaded, refresh, acceptPrices, accepting])

  return (
    <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>
  )
}

export function useIcaCartReview() {
  return useContext(ReviewContext)
}
