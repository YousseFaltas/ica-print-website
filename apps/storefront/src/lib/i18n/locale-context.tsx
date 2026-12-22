"use client"

import { createContext, useContext } from "react"
import {
  Dictionary,
  Locale,
  getDictionary,
} from "./dictionaries"

type LocaleContextValue = {
  locale: Locale
  dictionary: Dictionary
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  dictionary: getDictionary("en"),
})

export function LocaleProvider({
  locale,
  children,
}: {
  locale: Locale
  children: React.ReactNode
}) {
  return (
    <LocaleContext.Provider
      value={{ locale, dictionary: getDictionary(locale) }}
    >
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  return useContext(LocaleContext)
}
