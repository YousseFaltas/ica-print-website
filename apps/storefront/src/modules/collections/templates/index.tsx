import IcaListing from "@modules/store/components/ica-listing"
import { ListingState } from "@modules/store/components/ica-listing/query"
import { HttpTypes } from "@medusajs/types"

export default function CollectionTemplate({
  collection,
  countryCode,
  state,
}: {
  collection: HttpTypes.StoreCollection
  countryCode: string
  state: ListingState
}) {
  return (
    <IcaListing
      state={state}
      countryCode={countryCode}
      pathname={`/collections/${collection.handle}`}
      title={collection.title}
      collectionId={collection.id}
      showSearch
    />
  )
}
