import { SelectedModelProvider } from "@modules/custom-printing/context/selected-model"

export default function CustomPrintingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <SelectedModelProvider>{children}</SelectedModelProvider>
}
