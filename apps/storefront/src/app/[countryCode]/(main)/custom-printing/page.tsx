import type { Metadata } from "next"

import { STORE_NAME } from "@lib/util/site"
import { Heading, Text } from "@modules/common/components/ui"
import Faq from "@modules/custom-printing/components/faq"
import HowItWorks from "@modules/custom-printing/components/how-it-works"
import StlFileSelector from "@modules/custom-printing/components/stl-file-selector"

export const metadata: Metadata = {
  title: `Custom 3D Printing | ${STORE_NAME}`,
}

export default function CustomPrintingPage() {
  return (
    <>
      <section className="content-container max-w-3xl py-12 small:py-20">
        <div className="mb-8 text-center">
          <Heading level="h1" className="mb-3 text-ui-fg-base">
            Custom 3D Printing
          </Heading>
          <Text className="text-ui-fg-subtle">
            Start your custom print by selecting a 3D model from your device.
          </Text>
        </div>
        <StlFileSelector />
      </section>
      <HowItWorks />
      <Faq />
    </>
  )
}
