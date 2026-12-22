import { notFound } from "next/navigation"

import InteractiveLink from "@modules/common/components/interactive-link"
import IcaListing from "@modules/store/components/ica-listing"
import { ListingState } from "@modules/store/components/ica-listing/query"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"

export default function CategoryTemplate({
  category,
  countryCode,
  state,
}: {
  category: HttpTypes.StoreProductCategory
  countryCode: string
  state: ListingState
}) {
  if (!category || !countryCode) notFound()

  const parents = [] as HttpTypes.StoreProductCategory[]

  const getParents = (category: HttpTypes.StoreProductCategory) => {
    if (category.parent_category) {
      parents.push(category.parent_category)
      getParents(category.parent_category)
    }
  }

  getParents(category)

  return (
    <IcaListing
      state={state}
      countryCode={countryCode}
      pathname={`/categories/${category.handle}`}
      title={category.name}
      fixedCategoryId={category.id}
      showSearch
      header={
        <div>
          <div className="mb-4 flex flex-row gap-4 text-2xl-semi">
            {parents.map((parent) => (
              <span key={parent.id} className="text-ui-fg-subtle">
                <LocalizedClientLink
                  className="me-4 hover:text-black"
                  href={`/categories/${parent.handle}`}
                  data-testid="sort-by-link"
                >
                  {parent.name}
                </LocalizedClientLink>
                /
              </span>
            ))}
            <h1 data-testid="category-page-title">{category.name}</h1>
          </div>
          {category.description && (
            <div className="mb-4 text-base-regular">
              <p>{category.description}</p>
            </div>
          )}
          {category.category_children && category.category_children.length > 0 && (
            <ul className="grid grid-cols-1 gap-2 text-base-large">
              {category.category_children.map((child) => (
                <li key={child.id}>
                  <InteractiveLink href={`/categories/${child.handle}`}>
                    {child.name}
                  </InteractiveLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      }
    />
  )
}
