"use client"

import { DocumentText } from "@medusajs/icons"
import { Button, Text, clx } from "@modules/common/components/ui"
import { useSelectedModel } from "@modules/custom-printing/context/selected-model"
import { formatFileSize } from "@modules/custom-printing/utils/format-file-size"
import { useParams, useRouter } from "next/navigation"
import { useId, useRef, useState, type DragEvent } from "react"

const DEFAULT_MAX_FILE_SIZE_MB = 25
const BYTES_PER_MB = 1_000_000

function getFileError(file: File, maxFileSizeMb: number) {
  if (!file.name.toLowerCase().endsWith(".stl")) {
    return "Choose an STL file with the .stl extension."
  }

  if (file.size === 0) {
    return "This STL file is empty. Choose a file that contains your model."
  }

  if (file.size > maxFileSizeMb * BYTES_PER_MB) {
    return `This STL file is too large. The maximum size is ${maxFileSizeMb} MB.`
  }

  return null
}

export default function StlFileSelector({
  maxFileSizeMb = DEFAULT_MAX_FILE_SIZE_MB,
  navigateOnSelect = true,
  variant = "default",
}: {
  maxFileSizeMb?: number
  navigateOnSelect?: boolean
  variant?: "default" | "compact"
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const helpId = useId()
  const router = useRouter()
  const { countryCode } = useParams()
  const { file, setFile } = useSelectedModel()
  const [error, setError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const isCompact = variant === "compact"

  function selectFiles(files: FileList | null) {
    if (!files?.length) {
      return
    }

    if (files.length > 1) {
      setError("Choose one STL file at a time.")
      return
    }

    const nextFile = files[0]
    const nextError = getFileError(nextFile, maxFileSizeMb)

    setError(nextError)
    if (nextError) {
      return
    }

    setFile(nextFile)

    if (navigateOnSelect) {
      const code = Array.isArray(countryCode) ? countryCode[0] : countryCode
      router.push(`/${code}/custom-printing/configure`)
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) {
      return
    }

    event.preventDefault()
    event.dataTransfer.dropEffect = "copy"
    setIsDragging(true)
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return
    }

    setIsDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    selectFiles(event.dataTransfer.files)
  }

  return (
    <div
      className={clx(
        "flex flex-col gap-4 rounded-rounded border border-dashed text-center",
        isCompact
          ? "items-stretch px-3 py-4"
          : "items-center px-4 py-10 small:px-8",
        isDragging
          ? "border-ui-fg-base bg-ui-bg-subtle"
          : "border-ui-border-base"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {!isCompact && (
        <DocumentText aria-hidden="true" className="h-8 w-8 text-ui-fg-subtle" />
      )}
      <div>
        <Text className="font-medium text-ui-fg-base">
          {isCompact
            ? "Replace your STL file"
            : "Drag and drop your STL file here"}
        </Text>
        <Text id={helpId} className="mt-1 text-ui-fg-subtle">
          One STL file, up to {maxFileSizeMb} MB.
        </Text>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".stl"
        aria-label="STL file"
        aria-describedby={helpId}
        hidden
        onChange={(event) => {
          selectFiles(event.currentTarget.files)
          event.currentTarget.value = ""
        }}
      />
      <Button
        type="button"
        variant={isCompact ? "secondary" : "primary"}
        size={isCompact ? "small" : "medium"}
        aria-describedby={helpId}
        onClick={() => inputRef.current?.click()}
      >
        {file ? "Replace file" : "Choose STL file"}
      </Button>
      <div role="status" className="max-w-full break-all empty:absolute">
        {file && (
          <Text className="text-ui-fg-subtle">
            Selected file:{" "}
            <span className="font-medium text-ui-fg-base">{file.name}</span>
            {" · "}
            {formatFileSize(file.size)}
          </Text>
        )}
      </div>
      <div role="alert" className="text-ui-fg-error empty:absolute">
        {error && <Text>{error}</Text>}
      </div>
    </div>
  )
}
