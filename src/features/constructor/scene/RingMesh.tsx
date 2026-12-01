"use client";

import { useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo } from "react";
import type { BufferGeometry } from "three";
import { buildEngravingMesh } from "../geometry/engravingMesh";
import { patinaColors } from "../geometry/patina";
import { buildRingGeometry } from "../geometry/ring";
import type { GeometryQuality } from "../geometry/types";
import { DEFAULT_RING_CONFIG, useConstructorStore } from "../store";
import { recordRebuild } from "./devStatsStore";
import { getCollarMaterial, getMetalMaterial } from "./materialCache";
import { StoneMesh } from "./StoneMesh";
import { toBufferGeometry } from "./toBufferGeometry";

/**
 * Builds the ring from the store. Only the fields that shape the geometry are watched, so a
 * metal, finish or stone change does not rebuild it. While a slider is dragged the quality is "low".
 */
export const RingMesh = memo(function RingMesh() {
  const shape = useConstructorStore((state) => state.config.shape);
  const thickness = useConstructorStore((state) => state.config.thickness);
  const width = useConstructorStore((state) => state.config.width);
  const melt = useConstructorStore((state) => state.config.melt);
  const bend = useConstructorStore((state) => state.config.bend);
  const asymmetry = useConstructorStore((state) => state.config.asymmetry);
  const twist = useConstructorStore((state) => state.config.twist);
  const ukSize = useConstructorStore((state) => state.config.ukSize);
  const metal = useConstructorStore((state) => state.config.metal);
  const finish = useConstructorStore((state) => state.config.finish);
  const engraving = useConstructorStore((state) => state.config.engraving);
  const stones = useConstructorStore((state) => state.config.stones);
  const dragging = useConstructorStore((state) => state.dragging);
  const invalidate = useThree((state) => state.invalidate);

  const quality: GeometryQuality = dragging ? "low" : "high";
  const built = useMemo(() => {
    const start = performance.now();
    const config = { ...DEFAULT_RING_CONFIG, shape, thickness, width, melt, bend, asymmetry, twist, ukSize };
    const data = buildRingGeometry(config, quality);
    if (process.env.NODE_ENV === "development") recordRebuild(performance.now() - start);
    return { anchors: data.anchors, surface: data.surface, data, quality };
  }, [shape, thickness, width, melt, bend, asymmetry, twist, ukSize, quality]);

  // The BufferGeometry follows the finish: patina adds vertex colours.
  const geometry = useMemo<BufferGeometry>(
    () => toBufferGeometry(built.data, finish === "patina" ? patinaColors(built.data.positions, built.data.normals) : undefined),
    [built, finish],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Engraving on the inner side: its own small mesh, rebuilt with the ring and the text.
  const engravingGeometry = useMemo<BufferGeometry | null>(() => {
    if (!engraving) return null;
    const { mesh } = buildEngravingMesh(built.surface, engraving);
    return mesh ? toBufferGeometry(mesh) : null;
  }, [built, engraving]);
  useEffect(() => () => engravingGeometry?.dispose(), [engravingGeometry]);

  const material = getMetalMaterial(metal, finish);
  // The scene renders on demand, so ask for a frame after every visible change.
  useEffect(() => {
    invalidate();
  }, [geometry, engravingGeometry, material, invalidate]);

  return (
    <>
      <mesh geometry={geometry} material={material} />
      {engravingGeometry ? <mesh geometry={engravingGeometry} material={getCollarMaterial(metal, finish)} /> : null}
      <StoneMesh stones={stones} anchors={built.anchors} surface={built.surface} metal={metal} finish={finish} quality={built.quality} />
    </>
  );
});
