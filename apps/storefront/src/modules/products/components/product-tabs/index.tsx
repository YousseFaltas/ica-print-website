"use client"

import { localizedText } from "@lib/i18n/dictionaries"
import { useLocale } from "@lib/i18n/locale-context"
import { HttpTypes } from "@medusajs/types"
import { useIcaSelection } from "../ica-selection/context"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

const ProductTabs = ({ product }: ProductTabsProps) => {
  const { locale, dictionary } = useLocale()
  const { details } = useIcaSelection()
  const labels = dictionary.product
  const spec = details?.print_spec

  const dimensions = spec
    ? `${spec.dimensions_cm.length_cm} × ${spec.dimensions_cm.width_cm} × ${spec.dimensions_cm.height_cm} ${
        locale === "ar" ? "سم" : "cm"
      }`
    : null

  const rows = spec
    ? [
        { label: labels.dimensions, value: dimensions },
        {
          label: labels.material,
          value: localizedText(locale, spec.material, spec.material_ar),
        },
        {
          label: labels.finish,
          value: localizedText(locale, spec.finish, spec.finish_ar),
        },
        {
          label: labels.weight,
          value: spec.weight_g ? `${spec.weight_g} ${locale === "ar" ? "جم" : "g"}` : "",
        },
        {
          label: labels.contents,
          value: localizedText(locale, spec.contents, spec.contents_ar),
        },
        {
          label: labels.care,
          value: localizedText(locale, spec.care, spec.care_ar),
        },
        {
          label: labels.assembly,
          value: localizedText(locale, spec.assembly, spec.assembly_ar),
        },
        {
          label: labels.pieceCount,
          value: spec.piece_count ? String(spec.piece_count) : "",
        },
        {
          label: labels.intendedUse,
          value: localizedText(locale, spec.intended_use, spec.intended_use_ar),
        },
      ].filter((row) => Boolean(row.value?.trim()))
    : []

  return (
    <div className="flex flex-col gap-y-6 text-small-regular" data-testid="ica-product-details">
      {product.description && (
        <section className="flex flex-col gap-y-2">
          <h2 className="text-base-semi">{labels.description}</h2>
          <p
            className="text-ui-fg-subtle whitespace-pre-line"
            data-testid="product-description"
          >
            {product.description}
          </p>
        </section>
      )}

      {rows.length > 0 && (
        <section className="flex flex-col gap-y-2">
          <h2 className="text-base-semi">{labels.specifications}</h2>
          <dl className="flex flex-col gap-y-2">
            {rows.map((row) => (
              <div key={row.label} className="grid grid-cols-2 gap-x-4">
                <dt className="font-semibold">{row.label}</dt>
                <dd className="text-ui-fg-subtle whitespace-pre-line">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="flex flex-col gap-y-2 text-ui-fg-subtle">
        <p>{labels.layerLines}</p>
        <p>{labels.heatCare}</p>
      </section>

      <section className="flex flex-col gap-y-3">
        <div>
          <h2 className="text-base-semi">{labels.shippingTitle}</h2>
          <p className="text-ui-fg-subtle">{labels.shippingText}</p>
        </div>
        <div>
          <h2 className="text-base-semi">{labels.paymentTitle}</h2>
          <p className="text-ui-fg-subtle">{labels.paymentText}</p>
        </div>
      </section>
    </div>
  )
}

export default ProductTabs
