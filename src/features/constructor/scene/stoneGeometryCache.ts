import type { BufferGeometry } from "three";
import type { RingStone } from "@/lib/schemas/ring-config";
import { buildStoneGeometry } from "../geometry/stone";
import { toBufferGeometry } from "./toBufferGeometry";

// Stone geometries are shared by cut and diameter (a multiple of 0.1 mm, so at most about
// 60 of them exist) and live as long as the page, so they are never disposed one by one.
const cache = new Map<string, BufferGeometry>();

export function getStoneGeometry(cut: RingStone["cut"], diameterMm: number): BufferGeometry {
  const key = `${cut}:${diameterMm.toFixed(1)}`;
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = toBufferGeometry(buildStoneGeometry(cut, diameterMm, "high"));
    cache.set(key, geometry);
  }
  return geometry;
}
