"use client"

import React, { createContext, useContext, useState } from "react"

type SelectedModelContextValue = {
  file: File | null
  setFile: (file: File) => void
  clearFile: () => void
}

const SelectedModelContext = createContext<SelectedModelContextValue | null>(
  null
)

export function SelectedModelProvider({
  children,
}: {
  children?: React.ReactNode
}) {
  const [file, setSelectedFile] = useState<File | null>(null)

  return (
    <SelectedModelContext.Provider
      value={{
        file,
        setFile: (nextFile) => setSelectedFile(nextFile),
        clearFile: () => setSelectedFile(null),
      }}
    >
      {children}
    </SelectedModelContext.Provider>
  )
}

export function useSelectedModel() {
  const context = useContext(SelectedModelContext)

  if (context === null) {
    throw new Error("useSelectedModel must be used within a SelectedModelProvider")
  }

  return context
}
