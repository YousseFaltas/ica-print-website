"use client"

import { Text } from "@modules/common/components/ui"
import { isWebGLAvailable } from "@modules/custom-printing/utils/is-webgl-available"
import {
  disposeGeometry,
  getFileKey,
  loadStlGeometry,
  StlLoadError,
  type ModelDimensionsMm,
} from "@modules/custom-printing/utils/load-stl-geometry"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import type { BufferGeometry } from "three"

import ModelInformation from "./model-information"
import ModelViewerControls from "./model-viewer-controls"
import type { ModelViewerCanvasApi } from "./model-viewer-canvas"

const ModelViewerCanvas = dynamic(() => import("./model-viewer-canvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[280px] items-center justify-center small:min-h-[420px]">
      <Text className="text-ui-fg-subtle">Loading 3D viewer…</Text>
    </div>
  ),
})

export default function ModelViewer({ file }: { file: File }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<ModelViewerCanvasApi | null>(null)
  const geometryRef = useRef<BufferGeometry | null>(null)
  const loadedKeyRef = useRef<string | null>(null)

  const [webglSupported] = useState(() => isWebGLAvailable())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [geometry, setGeometry] = useState<BufferGeometry | null>(null)
  const [dimensions, setDimensions] = useState<ModelDimensionsMm | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    const fileKey = getFileKey(file)

    if (loadedKeyRef.current === fileKey && geometryRef.current) {
      setGeometry(geometryRef.current)
      setIsLoading(false)
      return
    }

    let cancelled = false

    setIsLoading(true)
    setError(null)
    setDimensions(null)

    loadStlGeometry(file)
      .then((loaded) => {
        if (cancelled) {
          disposeGeometry(loaded.geometry)
          return
        }

        disposeGeometry(geometryRef.current)
        geometryRef.current = loaded.geometry
        loadedKeyRef.current = loaded.fileKey
        setGeometry(loaded.geometry)
        setDimensions(loaded.dimensions)
        setIsLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return
        }

        disposeGeometry(geometryRef.current)
        geometryRef.current = null
        loadedKeyRef.current = null
        setGeometry(null)
        setDimensions(null)
        setIsLoading(false)
        setError(
          err instanceof StlLoadError
            ? err.message
            : "Could not preview this STL file. Choose a different model."
        )
      })

    return () => {
      cancelled = true
    }
  }, [file])

  useEffect(() => {
    return () => {
      disposeGeometry(geometryRef.current)
      geometryRef.current = null
      loadedKeyRef.current = null
    }
  }, [])

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(document.fullscreenElement === containerRef.current)
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange)
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange)
    }
  }, [])

  async function toggleFullscreen() {
    const node = containerRef.current
    if (!node) {
      return
    }

    try {
      if (document.fullscreenElement === node) {
        await document.exitFullscreen()
      } else {
        await node.requestFullscreen()
      }
    } catch {
      setError("Fullscreen is not available in this browser.")
    }
  }

  const canInteract = Boolean(geometry) && !isLoading && !error && webglSupported

  return (
    <div>
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-rounded border border-ui-border-base bg-ui-bg-subtle"
      >
        <div className="h-[280px] w-full small:h-[420px]">
          {!webglSupported ? (
            <div className="flex h-full items-center justify-center px-4 text-center">
              <Text className="text-ui-fg-subtle">
                3D preview needs WebGL. Try another browser or update your
                graphics drivers.
              </Text>
            </div>
          ) : isLoading ? (
            <div className="flex h-full items-center justify-center">
              <Text className="text-ui-fg-subtle">Loading model…</Text>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex h-full items-center justify-center px-4 text-center"
            >
              <Text className="text-ui-fg-error">{error}</Text>
            </div>
          ) : geometry ? (
            <ModelViewerCanvas
              key={getFileKey(file)}
              geometry={geometry}
              apiRef={apiRef}
            />
          ) : null}
        </div>
      </div>

      <ModelInformation file={file} dimensions={dimensions} />

      <ModelViewerControls
        disabled={!canInteract}
        isFullscreen={isFullscreen}
        onReset={() => apiRef.current?.reset()}
        onFit={() => apiRef.current?.fit()}
        onToggleFullscreen={toggleFullscreen}
      />

      {error && webglSupported && (
        <div role="alert" className="mt-2">
          <Text className="text-ui-fg-error">
            Replace the file in the panel to try another model.
          </Text>
        </div>
      )}
    </div>
  )
}
