import { isEmpty } from "./isEmpty"

type ConvertToLocaleParams = {
  amount: number
  currency_code: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
  locale?: string
}

export const convertToLocale = ({
  amount,
  currency_code,
  minimumFractionDigits,
  maximumFractionDigits,
  locale = "en-US",
}: ConvertToLocaleParams) => {
  if (!currency_code || isEmpty(currency_code)) {
    return amount.toString()
  }

  if (currency_code.toLowerCase() === "egp") {
    const formatted = new Intl.NumberFormat(
      locale.toLowerCase().startsWith("ar") ? "ar-EG" : "en-EG",
      {
        minimumFractionDigits:
          minimumFractionDigits ?? (Number.isInteger(amount) ? 0 : 2),
        maximumFractionDigits: maximumFractionDigits ?? 2,
      }
    ).format(amount)
    return `${formatted} EGP`
  }

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency_code,
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(amount)
}
