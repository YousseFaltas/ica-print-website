import { Heading, Text } from "@modules/common/components/ui"

export default function QuotationPlaceholder() {
  return (
    <div className="flex flex-col gap-2 border-t border-ui-border-base pt-6">
      <Heading level="h3" className="text-ui-fg-base">
        Quote
      </Heading>
      <Text className="text-ui-fg-subtle">
        Quantity, estimated price, and add to cart will appear here later.
      </Text>
    </div>
  )
}
