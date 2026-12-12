"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heading, Text } from "@modules/common/components/ui"
import { useSelectedModel } from "@modules/custom-printing/context/selected-model"
import { useParams, useRouter } from "next/navigation"
import { useEffect } from "react"

import ModelViewerPlaceholder from "./model-viewer-placeholder"
import PrintConfigurationPlaceholder from "./print-configuration-placeholder"
import QuotationPlaceholder from "./quotation-placeholder"
import StlFileSelector from "./stl-file-selector"

export default function ConfigurePage() {
  const router = useRouter()
  const { countryCode } = useParams()
  const { file } = useSelectedModel()

  useEffect(() => {
    if (file) {
      return
    }

    const code = Array.isArray(countryCode) ? countryCode[0] : countryCode
    router.replace(`/${code}/custom-printing`)
  }, [countryCode, file, router])

  if (!file) {
    return (
      <div className="content-container py-12">
        <Text className="text-ui-fg-subtle">Returning to file selection…</Text>
      </div>
    )
  }

  return (
    <div
      className="content-container flex flex-col py-6 small:flex-row small:items-start"
      data-testid="custom-printing-configure"
    >
      <div className="relative w-full small:flex-1">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <Heading level="h1" className="text-ui-fg-base">
            Configure your print
          </Heading>
          <LocalizedClientLink
            href="/custom-printing"
            className="text-sm text-ui-fg-subtle underline-offset-4 hover:text-ui-fg-base hover:underline"
          >
            Back to upload
          </LocalizedClientLink>
        </div>
        <ModelViewerPlaceholder file={file} />
      </div>

      <aside className="flex w-full flex-col gap-y-8 py-8 small:sticky small:top-48 small:max-w-[300px] small:py-0 small:pl-8">
        <PrintConfigurationPlaceholder />
        <QuotationPlaceholder />
        <StlFileSelector navigateOnSelect={false} variant="compact" />
      </aside>
    </div>
  )
}
