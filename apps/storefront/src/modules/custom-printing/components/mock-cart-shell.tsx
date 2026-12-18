"use client"

import { MockCartProvider } from "@modules/custom-printing/context/mock-cart"

export default function MockCartShell({
  children,
}: {
  children: React.ReactNode
}) {
  return <MockCartProvider>{children}</MockCartProvider>
}
