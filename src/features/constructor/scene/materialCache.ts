import type { RingStoneType } from "@/lib/constants";
import { MeshPhysicalMaterial } from "three";
import { FINISH_SPECS, METAL_MATERIALS, STONE_MATERIALS, type RingFinish, type RingMetal } from "../materials";

// Materials are created once and shared by every rebuild of the ring.
const metals = new Map<string, MeshPhysicalMaterial>();
const collars = new Map<string, MeshPhysicalMaterial>();
const stones = new Map<RingStoneType, MeshPhysicalMaterial>();

/** Cast metal is a little rougher than the polished ribbon. */
const COLLAR_EXTRA_ROUGHNESS = 0.12;

function finishParams(metal: RingMetal, finish: RingFinish) {
  const params = METAL_MATERIALS[metal];
  const spec = FINISH_SPECS[finish];
  return {
    ...params,
    roughness: Math.min(1, params.roughness + spec.roughnessAdd),
    envMapIntensity: params.envMapIntensity * spec.envFactor,
  };
}

/**
 * The ring body. Patina uses vertex colours (brightness per vertex from the geometry), which
 * multiply the metal colour; the other finishes do not.
 */
export function getMetalMaterial(metal: RingMetal, finish: RingFinish = "polished"): MeshPhysicalMaterial {
  const key = `${metal}:${finish}`;
  let material = metals.get(key);
  if (!material) {
    material = new MeshPhysicalMaterial({ ...finishParams(metal, finish), vertexColors: FINISH_SPECS[finish].vertexColors });
    metals.set(key, material);
  }
  return material;
}

/** Collars and the engraving: the same metal, a little rougher, never with vertex colours. */
export function getCollarMaterial(metal: RingMetal, finish: RingFinish = "polished"): MeshPhysicalMaterial {
  const key = `${metal}:${finish}`;
  let material = collars.get(key);
  if (!material) {
    const params = finishParams(metal, finish);
    material = new MeshPhysicalMaterial({
      ...params,
      roughness: Math.min(1, params.roughness + COLLAR_EXTRA_ROUGHNESS),
    });
    collars.set(key, material);
  }
  return material;
}

export function getStoneMaterial(stone: RingStoneType): MeshPhysicalMaterial {
  let material = stones.get(stone);
  if (!material) {
    material = new MeshPhysicalMaterial({ ...STONE_MATERIALS[stone] });
    stones.set(stone, material);
  }
  return material;
}
