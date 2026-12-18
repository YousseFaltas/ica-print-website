import { Text } from "@modules/common/components/ui"
import {
  STL_UNIT_LABEL,
  type ModelDimensionsMm,
} from "@modules/custom-printing/utils/load-stl-geometry"
import { formatFileSize } from "@modules/custom-printing/utils/format-file-size"

function formatDimension(value: number) {
  return value.toLocaleString(undefined, {
    maximumFractionDigits: value >= 100 ? 1 : 2,
  })
}

export default function ModelInformation({
  file,
  dimensions,
}: {
  file: File
  dimensions: ModelDimensionsMm | null
}) {
  return (
    <div className="mt-3 flex flex-col gap-1">
      <Text className="max-w-full break-all text-ui-fg-subtle">
        <span className="font-medium text-ui-fg-base">{file.name}</span>
        {" · "}
        {formatFileSize(file.size)}
      </Text>
      {dimensions && (
        <>
          <Text className="text-ui-fg-subtle">
            {formatDimension(dimensions.width)} ×{" "}
            {formatDimension(dimensions.depth)} ×{" "}
            {formatDimension(dimensions.height)} {STL_UNIT_LABEL}
            {" (W × D × H)"}
          </Text>
          <Text className="text-ui-fg-muted text-sm">
            Dimensions assume STL units are millimeters.
          </Text>
        </>
      )}
    </div>
  )
}
