"use client"

import * as Accordion from "@radix-ui/react-accordion"

import { Heading, Text } from "@modules/common/components/ui"
import ChevronDown from "@modules/common/icons/chevron-down"
import { customPrintingFaq } from "../content/faq"

export default function Faq() {
  return (
    <section
      aria-labelledby="custom-printing-faq"
      className="content-container max-w-3xl pb-12 small:pb-20"
    >
      <Heading id="custom-printing-faq" className="mb-2 text-ui-fg-base">
        Frequently Asked Questions
      </Heading>
      <Text className="mb-6 text-ui-fg-subtle">
        Answers to common questions about custom 3D printing at ICA Print.
      </Text>
      <Accordion.Root type="single" collapsible className="w-full">
        {customPrintingFaq.map(({ id, question, answer }) => (
          <Accordion.Item
            key={id}
            value={id}
            className="border-t border-ui-border-base last:border-b"
          >
            <Accordion.Header asChild>
              <h3>
                <Accordion.Trigger
                  className="group flex min-h-12 w-full items-center justify-between gap-4 px-2 py-3 text-left text-sm font-medium text-ui-fg-base hover:bg-ui-bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ui-fg-base"
                  aria-label={question}
                >
                  <span>{question}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="shrink-0 text-ui-fg-subtle transition-transform duration-200 group-data-[state=open]:rotate-180"
                  />
                </Accordion.Trigger>
              </h3>
            </Accordion.Header>
            <Accordion.Content className="overflow-hidden radix-state-closed:animate-accordion-close radix-state-open:animate-accordion-open">
              <Text className="px-2 pb-4 text-ui-fg-subtle">{answer}</Text>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </section>
  )
}
