import type { AnchorArc } from "./shapes/common";
import { wrapPi } from "./shapes/common";
import type { RingAnchor } from "./types";

/**
 * Seat of each slot, in steps of `AnchorArc.spacing` away from the arc centre. The order goes
 * from the middle outwards, so the first stone sits in the middle and the next ones grow
 * to both sides.
 */
const SEAT_OFFSETS = [0, 1, -1, 2, -2, 3] as const;

/** The seat on the highest point of ring `ring`; `seatDv` moves it along the axis. */
export function seatAtRing(
  grid: Float32Array,
  points: number,
  angles: Float64Array,
  topIndex: Int32Array,
  seatDv: Float64Array,
  ring: number,
): RingAnchor {
  const from = ((ring * points + (topIndex[ring] as number)) * 3);
  const theta = angles[ring] as number;
  return {
    position: {
      x: grid[from] as number,
      y: grid[from + 1] as number,
      z: (grid[from + 2] as number) + (seatDv[ring] as number),
    },
    // The bend moves whole cross-sections along the axis, so the normal at the top stays radial.
    normal: { x: Math.sin(theta), y: Math.cos(theta), z: 0 },
  };
}

/** Six seats on the top arc, each on the highest point of the nearest ring of the mesh. */
export function arcAnchors(
  grid: Float32Array,
  points: number,
  angles: Float64Array,
  topIndex: Int32Array,
  seatDv: Float64Array,
  arc: AnchorArc,
): RingAnchor[] {
  return SEAT_OFFSETS.map((offset) => {
    const wanted = arc.center + offset * arc.spacing;
    let ring = 0;
    let best = Infinity;
    for (let i = 0; i < angles.length; i++) {
      const distance = Math.abs(wrapPi((angles[i] as number) - wanted));
      if (distance < best - 1e-9) {
        best = distance;
        ring = i;
      }
    }
    return seatAtRing(grid, points, angles, topIndex, seatDv, ring);
  });
}
