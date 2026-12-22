import { getBaseURL } from "@lib/util/env"
import { getLocale } from "@lib/data/locale-actions"
import { normalizeLocale } from "@lib/i18n/dictionaries"
import { LocaleProvider } from "@lib/i18n/locale-context"
import { IcaCartReviewProvider } from "@modules/cart/components/ica-cart-review/context"
import { Metadata } from "next"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const locale = normalizeLocale(await getLocale())

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} data-mode="light">
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
      </head>
      <body>
        <LocaleProvider locale={locale}>
          <IcaCartReviewProvider>
            <main className="relative">{props.children}</main>
          </IcaCartReviewProvider>
        </LocaleProvider>
      </body>
    </html>
  )
}
