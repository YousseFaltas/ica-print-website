"use client"

import { Heading } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import React from "react"
import { useLocale } from "@lib/i18n/locale-context"

const Help = () => {
  const { dictionary } = useLocale()
  return (
    <div className="mt-6">
      <Heading className="text-base-semi">{dictionary.checkout.needHelp}</Heading>
      <div className="text-base-regular my-2">
        <ul className="gap-y-2 flex flex-col">
          <li>
            <LocalizedClientLink href="/contact">
              {dictionary.checkout.contactLink}
            </LocalizedClientLink>
          </li>
          <li>
            <LocalizedClientLink href="/contact">
              {dictionary.checkout.returns}
            </LocalizedClientLink>
          </li>
        </ul>
      </div>
    </div>
  )
}

export default Help
