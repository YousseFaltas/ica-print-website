"use client"

import { updateLocale } from "@lib/data/locale-actions"
import { useLocale } from "@lib/i18n/locale-context"
import { useRouter } from "next/navigation"
import { useTransition } from "react"

type LanguageSelectProps = {
  compact?: boolean
}

const LanguageSelect = ({ compact = false }: LanguageSelectProps) => {
  const { locale, dictionary } = useLocale()
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const changeLocale = (next: "en" | "ar") => {
    if (next === locale) {
      return
    }
    startTransition(async () => {
      await updateLocale(next)
      router.refresh()
    })
  }

  return (
    <div
      className="flex items-center gap-x-2 txt-compact-small"
      role="group"
      aria-label={dictionary.nav.language}
      data-testid="language-select"
    >
      {!compact && <span>{dictionary.nav.language}:</span>}
      <button
        type="button"
        onClick={() => changeLocale("en")}
        disabled={isPending}
        aria-pressed={locale === "en"}
        lang="en"
        className={`min-h-11 px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
          locale === "en" ? "font-semibold underline" : "hover:underline"
        }`}
      >
        {dictionary.nav.english}
      </button>
      <span aria-hidden="true">/</span>
      <button
        type="button"
        onClick={() => changeLocale("ar")}
        disabled={isPending}
        aria-pressed={locale === "ar"}
        lang="ar"
        className={`min-h-11 px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
          locale === "ar" ? "font-semibold underline" : "hover:underline"
        }`}
      >
        {dictionary.nav.arabic}
      </button>
    </div>
  )
}

export default LanguageSelect
