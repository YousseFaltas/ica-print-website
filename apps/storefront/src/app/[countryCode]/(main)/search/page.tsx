import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getLocale } from "@lib/data/locale-actions"
import { getRegion } from "@lib/data/regions"
import { getDictionary } from "@lib/i18n/dictionaries"
import IcaListing from "@modules/store/components/ica-listing"
import {
  ListingSearchParams,
  parseListingState,
} from "@modules/store/components/ica-listing/query"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<ListingSearchParams>
}

const getQuery = (q?: string | string[]) =>
  (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 200) ?? ""

export async function generateMetadata(props: Props): Promise<Metadata> {
  const query = getQuery((await props.searchParams).q)
  const dictionary = getDictionary(await getLocale())
  return {
    title: query
      ? `${dictionary.catalog.searchResults} "${query}"`
      : dictionary.catalog.search,
    robots: { index: false, follow: true },
  }
}

export default async function SearchPage(props: Props) {
  const { countryCode } = await props.params
  const searchParams = await props.searchParams
  const query = getQuery(searchParams.q)

  const region = await getRegion(countryCode)
  if (!region) {
    notFound()
  }

  const dictionary = getDictionary(await getLocale())
  const title = query
    ? `${dictionary.catalog.searchResults} "${query}"`
    : dictionary.catalog.search

  return (
    <div data-testid="search-container">
      <IcaListing
        state={{ ...parseListingState(searchParams), q: query || undefined }}
        countryCode={countryCode}
        pathname="/search"
        title={title}
        showSearch
      />
    </div>
  )
}
