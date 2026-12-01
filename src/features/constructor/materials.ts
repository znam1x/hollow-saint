// Metal and stone looks. Tune the values here; nothing else needs to change.
// No textures, no transmission, no refraction (they are expensive).

import type { RingConfig } from "@/lib/schemas/ring-config";
import type { RingStoneType } from "@/lib/constants";

export type RingMetal = RingConfig["metal"];
export type RingFinish = RingConfig["finish"];

interface MetalMaterialSpec {
  color: string;
  metalness: number;
  roughness: number;
  envMapIntensity: number;
}

export const METAL_MATERIALS: Record<RingMetal, MetalMaterialSpec> = {
  // Cold, light chrome.
  silver: { color: "#d9dde1", metalness: 1, roughness: 0.1, envMapIntensity: 1.3 },
  yellow_gold: { color: "#f0c060", metalness: 1, roughness: 0.16, envMapIntensity: 1.2 },
  rose_gold: { color: "#e8a590", metalness: 1, roughness: 0.16, envMapIntensity: 1.2 },
  // A little warmer and softer than silver.
  white_gold: { color: "#e4e1da", metalness: 1, roughness: 0.2, envMapIntensity: 1.1 },
  // Near-black gloss with bright highlights.
  black_rhodium: { color: "#2b2e32", metalness: 1, roughness: 0.08, envMapIntensity: 1.9 },
};

interface StoneMaterialSpec {
  color: string;
  metalness: number;
  roughness: number;
  envMapIntensity: number;
  clearcoat: number;
  clearcoatRoughness: number;
}

export const STONE_MATERIALS: Record<RingStoneType, StoneMaterialSpec> = {
  black: { color: "#08090b", metalness: 0, roughness: 0.04, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.02 },
  red: { color: "#6b0a18", metalness: 0.1, roughness: 0.05, envMapIntensity: 1.8, clearcoat: 1, clearcoatRoughness: 0.02 },
  white: { color: "#f4f6f8", metalness: 0.05, roughness: 0.02, envMapIntensity: 2.6, clearcoat: 1, clearcoatRoughness: 0.01 },
  amethyst: { color: "#5a2a9a", metalness: 0.05, roughness: 0.04, envMapIntensity: 1.9, clearcoat: 1, clearcoatRoughness: 0.02 },
  citrine: { color: "#e6aa1e", metalness: 0.05, roughness: 0.04, envMapIntensity: 1.9, clearcoat: 1, clearcoatRoughness: 0.02 },
  garnet: { color: "#4a0612", metalness: 0.1, roughness: 0.06, envMapIntensity: 1.7, clearcoat: 1, clearcoatRoughness: 0.03 },
};

/**
 * How a finish changes the metal. Only procedural: roughness, reflections and (for patina) a
 * per-vertex brightness computed from the geometry. No textures.
 */
interface FinishSpec {
  /** Added to the roughness of the metal (the result is capped at 1). */
  roughnessAdd: number;
  /** Multiplies the environment reflection. */
  envFactor: number;
  /** Multiplies the metal colour (patina is a little darker overall). */
  colorFactor: number;
  /** Patina: the ring mesh gets vertex colours (dark hollows, light ridges). */
  vertexColors: boolean;
}

export const FINISH_SPECS: Record<RingFinish, FinishSpec> = {
  polished: { roughnessAdd: 0, envFactor: 1, colorFactor: 1, vertexColors: false },
  matte: { roughnessAdd: 0.38, envFactor: 0.75, colorFactor: 1, vertexColors: false },
  patina: { roughnessAdd: 0.22, envFactor: 0.85, colorFactor: 1, vertexColors: true },
};
