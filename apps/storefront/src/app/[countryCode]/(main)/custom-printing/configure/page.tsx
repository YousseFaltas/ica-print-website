import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { getRegion } from "@lib/data/regions"
import { STORE_NAME } from "@lib/util/site"
import ConfigurePage from "@modules/custom-printing/components/configure-page"

export const metadata: Metadata = {
  title: `Custom Print Configuration | ${STORE_NAME}`,
}

type Props = {
  params: Promise<{ countryCode: string }>
}

export default async function CustomPrintingConfigurePage(props: Props) {
  const params = await props.params
  const region = await getRegion(params.countryCode)

  if (!region) {
    notFound()
  }

  return (
    <ConfigurePage currencyCode={region.currency_code?.toLowerCase() ?? "usd"} />
  )
}
