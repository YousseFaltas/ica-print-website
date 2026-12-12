import { Heading, Text } from "@modules/common/components/ui"

export default function PrintConfigurationPlaceholder() {
  return (
    <div className="flex flex-col gap-2">
      <Heading level="h2" className="text-ui-fg-base">
        Print settings
      </Heading>
      <Text className="text-ui-fg-subtle">
        Material, color, quality, and infill options will appear here later.
      </Text>
    </div>
  )
}
