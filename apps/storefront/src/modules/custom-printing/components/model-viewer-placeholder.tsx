import { Heading, Text } from "@modules/common/components/ui"
import { formatFileSize } from "@modules/custom-printing/utils/format-file-size"

export default function ModelViewerPlaceholder({ file }: { file: File }) {
  return (
    <div className="flex min-h-[280px] w-full flex-col items-center justify-center gap-3 rounded-rounded border border-dashed border-ui-border-base px-4 py-12 text-center small:min-h-[420px]">
      <Heading level="h2" className="text-ui-fg-base">
        3D preview
      </Heading>
      <Text className="text-ui-fg-subtle">
        Model preview will appear here in a later step.
      </Text>
      <Text className="max-w-full break-all text-ui-fg-subtle">
        <span className="font-medium text-ui-fg-base">{file.name}</span>
        {" · "}
        {formatFileSize(file.size)}
      </Text>
    </div>
  )
}
