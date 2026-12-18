"use client"

import { Bounds, Grid, OrbitControls, useBounds } from "@react-three/drei"
import { Canvas, useThree } from "@react-three/fiber"
import { useEffect, type MutableRefObject } from "react"
import type { BufferGeometry } from "three"

export type ModelViewerCanvasApi = {
  reset: () => void
  fit: () => void
}

type ModelViewerCanvasProps = {
  geometry: BufferGeometry
  colorHex: string
  apiRef: MutableRefObject<ModelViewerCanvasApi | null>
}

function FitBridge({
  apiRef,
}: {
  apiRef: MutableRefObject<ModelViewerCanvasApi | null>
}) {
  const bounds = useBounds()
  const controls = useThree((state) => state.controls)

  useEffect(() => {
    bounds.refresh().clip().fit()

    apiRef.current = {
      fit: () => {
        bounds.refresh().clip().fit()
      },
      reset: () => {
        const orbit = controls as { reset?: () => void } | null
        orbit?.reset?.()
        bounds.refresh().clip().fit()
      },
    }

    return () => {
      apiRef.current = null
    }
    // bounds API is stable for this mount; remount canvas on file change instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiRef, controls])

  return null
}

function StlMesh({
  geometry,
  colorHex,
}: {
  geometry: BufferGeometry
  colorHex: string
}) {
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        color={colorHex}
        metalness={0.05}
        roughness={0.65}
      />
    </mesh>
  )
}

export default function ModelViewerCanvas({
  geometry,
  colorHex,
  apiRef,
}: ModelViewerCanvasProps) {
  return (
    <Canvas
      className="h-full w-full touch-none"
      dpr={[1, 1.5]}
      camera={{ position: [120, 90, 120], fov: 45, near: 0.1, far: 10000 }}
      gl={{ antialias: true, alpha: false }}
      onCreated={({ gl }) => {
        gl.setClearColor("#f3f4f6")
      }}
    >
      <ambientLight intensity={0.65} />
      <directionalLight position={[80, 120, 60]} intensity={0.9} />
      <directionalLight position={[-60, 40, -40]} intensity={0.35} />

      <Bounds fit clip observe margin={1.35}>
        <StlMesh geometry={geometry} colorHex={colorHex} />
        <FitBridge apiRef={apiRef} />
      </Bounds>

      <Grid
        infiniteGrid
        fadeDistance={400}
        sectionSize={20}
        cellSize={5}
        sectionColor="#d1d5db"
        cellColor="#e5e7eb"
        position={[0, 0, 0]}
      />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan
        enableZoom
        enableRotate
      />
    </Canvas>
  )
}
