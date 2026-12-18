"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Heading, Text } from "@modules/common/components/ui"
import { useSelectedModel } from "@modules/custom-printing/context/selected-model"
import { useParams, useRouter } from "next/navigation"
import { useEffect } from "react"

import ModelViewer from "./model-viewer"
import PrintConfigurationPanel from "./print-configuration-panel"
import QuotationSection from "./quotation-section"
import StlFileSelector from "./stl-file-selector"

export default function ConfigurePage({
  currencyCode,
}: {
  currencyCode: string
}) {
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
      className="content-container flex flex-col gap-y-6 py-6"
      data-testid="custom-printing-configure"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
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

      <div className="flex flex-col gap-8 small:flex-row small:items-start small:gap-10">
        <div className="relative min-w-0 w-full small:flex-1">
          <ModelViewer file={file} />
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-y-8 small:sticky small:top-48 small:w-[min(100%,28rem)] small:max-h-[calc(100vh-14rem)] small:overflow-y-auto small:pr-1">
          <PrintConfigurationPanel />
          <QuotationSection file={file} currencyCode={currencyCode} />
          <StlFileSelector navigateOnSelect={false} variant="compact" />
        </aside>
      </div>
    </div>
  )
}
