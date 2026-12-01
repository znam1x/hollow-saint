// Wave bend of the ring. Pure math: no three.js, no React.
//
// The whole cross-section is moved along the ring axis (z) by a sine of the ring angle. A
// cross-section is never rotated or scaled, so:
// - the inner surface keeps its radius in the ring plane (x, y): the flat inner diameter is
//   exactly 17.3 mm; only the z coordinate of the inner points changes;
// - at the top of the profile the surface normal stays radial, so stones need no tilt;
// - every shape survives any bend without clamping.

import { BEND } from "./budgets";

/** Axial offset (mm) of the centre line at ring angle `theta`. `bend` is 0..1. */
export function bendOffsetMm(theta: number, bend: number): number {
  if (bend === 0) return 0;
  return bend * BEND.amplitudeMm * Math.sin(BEND.waves * theta);
}
