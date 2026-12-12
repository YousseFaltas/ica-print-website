import type { Metadata } from "next"

import { STORE_NAME } from "@lib/util/site"
import ConfigurePage from "@modules/custom-printing/components/configure-page"

export const metadata: Metadata = {
  title: `Custom Print Configuration | ${STORE_NAME}`,
}

export default function CustomPrintingConfigurePage() {
  return <ConfigurePage />
}
