import { Box3, BufferGeometry, Vector3 } from "three"
import { STLLoader } from "three/addons/loaders/STLLoader.js"

/** Frontend soft limit — skip rendering models above this triangle count. */
export const MAX_STL_TRIANGLES = 1_500_000

/**
 * STL files do not encode units. ICA Print assumes uploaded coordinates
 * are millimeters for display and later quoting.
 */
export const STL_UNIT_LABEL = "mm"

export type ModelDimensionsMm = {
  width: number
  depth: number
  height: number
}

export type LoadedStlGeometry = {
  geometry: BufferGeometry
  dimensions: ModelDimensionsMm
  triangleCount: number
  fileKey: string
}

export class StlLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "StlLoadError"
  }
}

export function getFileKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`
}

function getTriangleCount(geometry: BufferGeometry) {
  const index = geometry.getIndex()
  if (index) {
    return Math.floor(index.count / 3)
  }

  const position = geometry.getAttribute("position")
  if (!position) {
    return 0
  }

  return Math.floor(position.count / 3)
}

function getDimensionsMm(geometry: BufferGeometry): ModelDimensionsMm {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox ?? new Box3()
  const size = new Vector3()
  box.getSize(size)

  return {
    width: size.x,
    depth: size.z,
    height: size.y,
  }
}

/**
 * Lay the longest axis flat (print-bed style) and place the bottom on y = 0.
 * Mutates the geometry in place.
 */
export function preparePrintPreviewGeometry(geometry: BufferGeometry) {
  geometry.computeBoundingBox()
  const size = new Vector3()
  geometry.boundingBox?.getSize(size)

  // If Y is the longest axis, rotate so the length lies in the XZ plane.
  if (size.y >= size.x && size.y >= size.z) {
    geometry.rotateX(-Math.PI / 2)
  }

  geometry.computeBoundingBox()
  const box = geometry.boundingBox ?? new Box3()
  const center = new Vector3()
  box.getCenter(center)

  geometry.translate(-center.x, -box.min.y, -center.z)
  geometry.computeBoundingBox()
}

export async function loadStlGeometry(file: File): Promise<LoadedStlGeometry> {
  let buffer: ArrayBuffer

  try {
    buffer = await file.arrayBuffer()
  } catch {
    throw new StlLoadError(
      "Could not read this STL file. Choose the file again."
    )
  }

  if (buffer.byteLength === 0) {
    throw new StlLoadError(
      "This STL file is empty. Choose a file that contains your model."
    )
  }

  let geometry: BufferGeometry

  try {
    geometry = new STLLoader().parse(buffer)
  } catch {
    throw new StlLoadError(
      "This STL file could not be read. It may be corrupted or incomplete."
    )
  }

  const position = geometry.getAttribute("position")
  if (!position || position.count === 0) {
    geometry.dispose()
    throw new StlLoadError(
      "This STL file has no usable geometry. Choose a different model."
    )
  }

  if (!geometry.getAttribute("normal")) {
    geometry.computeVertexNormals()
  }

  const triangleCount = getTriangleCount(geometry)
  if (triangleCount === 0) {
    geometry.dispose()
    throw new StlLoadError(
      "This STL file has no usable geometry. Choose a different model."
    )
  }

  if (triangleCount > MAX_STL_TRIANGLES) {
    geometry.dispose()
    throw new StlLoadError(
      "This model is too detailed to preview in the browser. Simplify the mesh and try again."
    )
  }

  preparePrintPreviewGeometry(geometry)

  const dimensions = getDimensionsMm(geometry)
  if (
    !Number.isFinite(dimensions.width) ||
    !Number.isFinite(dimensions.depth) ||
    !Number.isFinite(dimensions.height) ||
    (dimensions.width === 0 && dimensions.depth === 0 && dimensions.height === 0)
  ) {
    geometry.dispose()
    throw new StlLoadError(
      "This STL file has no measurable size. Choose a different model."
    )
  }

  return {
    geometry,
    dimensions,
    triangleCount,
    fileKey: getFileKey(file),
  }
}

export function disposeGeometry(geometry: BufferGeometry | null | undefined) {
  geometry?.dispose()
}
