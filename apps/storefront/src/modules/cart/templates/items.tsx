"use client"

import repeat from "@lib/util/repeat"
import { useLocale } from "@lib/i18n/locale-context"
import { HttpTypes } from "@medusajs/types"
import { Heading, Table } from "@modules/common/components/ui"

import Item from "@modules/cart/components/item"
import IcaPreparationSummaryView from "@modules/cart/components/ica-preparation-summary"
import { useIcaCartReview } from "@modules/cart/components/ica-cart-review/context"
import SkeletonLineItem from "@modules/skeletons/components/skeleton-line-item"

type ItemsTemplateProps = {
  cart?: HttpTypes.StoreCart
}

const ItemsTemplate = ({ cart }: ItemsTemplateProps) => {
  const items = cart?.items
  const { dictionary } = useLocale()
  const { review } = useIcaCartReview()
  return (
    <div>
      <div className="pb-3 flex items-center">
        <Heading className="text-[2rem] leading-[2.75rem]">{dictionary.cart.title}</Heading>
      </div>
      <Table>
        <Table.Header className="border-t-0">
          <Table.Row className="text-ui-fg-subtle txt-medium-plus">
            <Table.HeaderCell className="!ps-0 text-start">{dictionary.cart.item}</Table.HeaderCell>
            <Table.HeaderCell></Table.HeaderCell>
            <Table.HeaderCell>{dictionary.cart.quantity}</Table.HeaderCell>
            <Table.HeaderCell className="hidden small:table-cell">
              {dictionary.cart.price}
            </Table.HeaderCell>
            <Table.HeaderCell className="!pe-0 text-end">
              {dictionary.cart.total}
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {items
            ? items
                .sort((a, b) => {
                  return (a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1
                })
                .map((item) => {
                  return (
                    <Item
                      key={item.id}
                      item={item}
                      currencyCode={cart?.currency_code}
                    />
                  )
                })
            : repeat(5).map((i) => {
                return <SkeletonLineItem key={i} />
              })}
        </Table.Body>
      </Table>
      <div className="mt-4">
        <IcaPreparationSummaryView preparation={review?.preparation} />
      </div>
    </div>
  )
}

export default ItemsTemplate
