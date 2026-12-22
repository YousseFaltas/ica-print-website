import { getLocale } from "@lib/data/locale-actions"
import { getDictionary } from "@lib/i18n/dictionaries"
import IcaListing from "@modules/store/components/ica-listing"
import { ListingState } from "@modules/store/components/ica-listing/query"

const StoreTemplate = async ({
  countryCode,
  state,
}: {
  countryCode: string
  state: ListingState
}) => {
  const dictionary = getDictionary(await getLocale())

  return (
    <IcaListing
      state={state}
      countryCode={countryCode}
      pathname="/store"
      title={dictionary.catalog.allProducts}
      showSearch
    />
  )
}

export default StoreTemplate
