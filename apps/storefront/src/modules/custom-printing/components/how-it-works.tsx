import { Adjustments, ArrowUpTray, ShoppingCart, TruckFast } from "@medusajs/icons"
import { Heading, Text } from "@modules/common/components/ui"

const steps = [
  {
    title: "Upload your design",
    description: "Choose an STL file from your device.",
    icon: ArrowUpTray,
  },
  {
    title: "Customize your print",
    description: "Pick a material, color, quality, and quantity.",
    icon: Adjustments,
  },
  {
    title: "Place your order",
    description: "Review your quote, add your print to the cart, and check out.",
    icon: ShoppingCart,
  },
  {
    title: "Receive your print",
    description: "ICA Print makes and ships your model.",
    icon: TruckFast,
  },
]

export default function HowItWorks() {
  return (
    <section
      aria-labelledby="custom-printing-how-it-works"
      className="content-container max-w-5xl pb-12 small:pb-20"
    >
      <Heading id="custom-printing-how-it-works" className="mb-2 text-ui-fg-base">
        How It Works
      </Heading>
      <Text className="mb-6 text-ui-fg-subtle">
        You can select an STL file today. Configuration and ordering are coming
        later.
      </Text>
      <ol role="list" className="grid grid-cols-1 gap-4 xsmall:grid-cols-2 small:grid-cols-4">
        {steps.map(({ title, description, icon: Icon }, index) => (
          <li
            key={title}
            className="rounded-rounded border border-ui-border-base p-4"
          >
            <div
              aria-hidden="true"
              className="mb-3 flex items-center justify-between text-ui-fg-subtle"
            >
              <Icon className="h-5 w-5" />
              <span className="text-sm tabular-nums">{index + 1}</span>
            </div>
            <Heading level="h3" className="mb-1 text-ui-fg-base">
              {title}
            </Heading>
            <Text className="text-ui-fg-subtle">{description}</Text>
          </li>
        ))}
      </ol>
    </section>
  )
}
