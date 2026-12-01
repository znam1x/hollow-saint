"use client";

import { useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo } from "react";
import { BufferGeometry, Quaternion, Vector3 } from "three";
import type { RingStone } from "@/lib/schemas/ring-config";
import { buildCollarGeometry } from "../geometry/collar";
import { stoneLiftMm } from "../geometry/stone";
import { layoutStones, type PlacedStone } from "../geometry/stoneLayout";
import type { GeometryQuality, RingAnchor, RingSurface } from "../geometry/types";
import type { RingFinish, RingMetal } from "../materials";
import { getCollarMaterial, getStoneMaterial } from "./materialCache";
import { getStoneGeometry } from "./stoneGeometryCache";
import { toBufferGeometry } from "./toBufferGeometry";

const UP = new Vector3(0, 1, 0);

interface PlacedStoneMeshProps {
  placed: PlacedStone;
  surface: RingSurface;
  metal: RingMetal;
  finish: RingFinish;
  quality: GeometryQuality;
}

/** One stone on its cast collar: stands on the seat, turned along the seat normal. */
const PlacedStoneMesh = memo(function PlacedStoneMesh({ placed, surface, metal, finish, quality }: PlacedStoneMeshProps) {
  const { anchor, cut, diameterMm, stone } = placed;
  const geometry = getStoneGeometry(cut, diameterMm);
  const placement = useMemo(() => {
    const normal = new Vector3(anchor.normal.x, anchor.normal.y, anchor.normal.z).normalize();
    const position = new Vector3(anchor.position.x, anchor.position.y, anchor.position.z).addScaledVector(
      normal,
      stoneLiftMm(cut, diameterMm),
    );
    return { position, quaternion: new Quaternion().setFromUnitVectors(UP, normal) };
  }, [anchor, cut, diameterMm]);

  // The collar follows the ribbon surface, so it is rebuilt when the ring or the stone size changes.
  const collar = useMemo<BufferGeometry>(
    () => toBufferGeometry(buildCollarGeometry(surface, anchor, diameterMm, quality)),
    [surface, anchor, diameterMm, quality],
  );
  useEffect(() => () => collar.dispose(), [collar]);

  return (
    <>
      <mesh geometry={collar} material={getCollarMaterial(metal, finish)} />
      <mesh
        geometry={geometry}
        material={getStoneMaterial(stone)}
        position={placement.position}
        quaternion={placement.quaternion}
      />
    </>
  );
});

interface StoneMeshProps {
  stones: readonly RingStone[];
  anchors: readonly RingAnchor[];
  surface: RingSurface;
  metal: RingMetal;
  finish: RingFinish;
  quality: GeometryQuality;
}

/** All stones of the ring, each on its own seat. */
export const StoneMesh = memo(function StoneMesh({ stones, anchors, surface, metal, finish, quality }: StoneMeshProps) {
  const invalidate = useThree((state) => state.invalidate);
  const placed = useMemo(() => layoutStones(stones, anchors), [stones, anchors]);
  // The scene renders on demand: ask for a frame after the stones change.
  useEffect(() => {
    invalidate();
  }, [placed, invalidate]);

  return (
    <>
      {placed.map((item) => (
        <PlacedStoneMesh key={item.slot} placed={item} surface={surface} metal={metal} finish={finish} quality={quality} />
      ))}
    </>
  );
});
