import { PrintConfigurationProvider } from "@modules/custom-printing/context/print-configuration"
import { SelectedModelProvider } from "@modules/custom-printing/context/selected-model"

export default function CustomPrintingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SelectedModelProvider>
      <PrintConfigurationProvider>{children}</PrintConfigurationProvider>
    </SelectedModelProvider>
  )
}
