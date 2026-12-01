import { STONE_SIZE_MAX, STONE_SIZE_MIN, STONE_SIZE_MM } from "@/lib/constants";

/** Config size 0.3..1 -> diameter 3..6 mm (linear). Values outside the range are clamped. */
export function stoneDiameterMm(size: number): number {
  const clamped = Math.min(STONE_SIZE_MAX, Math.max(STONE_SIZE_MIN, Number.isFinite(size) ? size : STONE_SIZE_MIN));
  const share = (clamped - STONE_SIZE_MIN) / (STONE_SIZE_MAX - STONE_SIZE_MIN);
  return STONE_SIZE_MM.min + (STONE_SIZE_MM.max - STONE_SIZE_MM.min) * share;
}
import type { RingStone } from "@/lib/schemas/ring-config";
import { COLLAR, STONE_DIMENSIONS } from "./budgets";
import type { RingAnchor } from "./types";

export interface PlacedStone {
  slot: number;
  stone: RingStone["stone"];
  cut: RingStone["cut"];
  /** Final diameter in mm, a multiple of 0.1 (so geometries can be cached by size). */
  diameterMm: number;
  anchor: RingAnchor;
}

const PASSES = 8;

function distance(a: RingAnchor, b: RingAnchor): number {
  return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, a.position.z - b.position.z);
}

/**
 * Places the stones on their seats and sizes them. Where two collars would touch, the larger stone shrinks (the one in the
 * higher slot if they are equal), down to the smallest allowed size. Deterministic.
 */
export function layoutStones(stones: readonly RingStone[], anchors: readonly RingAnchor[]): PlacedStone[] {
  const placed = [...stones]
    .sort((a, b) => a.slot - b.slot)
    .flatMap((item) => {
      const anchor = anchors[item.slot];
      if (!anchor) return [];
      const diameterMm = stoneDiameterMm(item.size);
      return [{ slot: item.slot, stone: item.stone, cut: item.cut, diameterMm, anchor }];
    });

  for (let pass = 0; pass < PASSES; pass++) {
    let changed = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        if (!a || !b) continue;
        // Collars must not touch: footprint(a) + footprint(b) <= clearance * distance.
        const room =
          (STONE_DIMENSIONS.clearance * distance(a.anchor, b.anchor) - 2 * COLLAR.footprintBaseMm) /
          COLLAR.footprintRatio;
        if (a.diameterMm + b.diameterMm <= room) continue;
        const shrinkA = a.diameterMm > b.diameterMm;
        const target = shrinkA ? a : b;
        const other = shrinkA ? b : a;
        target.diameterMm = Math.max(STONE_SIZE_MM.min, room - other.diameterMm);
        changed = true;
      }
    }
    if (!changed) break;
  }

  return placed.map((item) => ({
    ...item,
    diameterMm: Math.max(STONE_SIZE_MM.min, Math.floor(item.diameterMm * 10 + 1e-9) / 10),
  }));
}
