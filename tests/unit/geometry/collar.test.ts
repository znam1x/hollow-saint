import { describe, expect, it } from "vitest";
import {
  COLLAR,
  COLLAR_MAX_VERTICES,
  COLLAR_SEGMENTS,
} from "../../../src/features/constructor/geometry/budgets";
import {
  buildCollarGeometry,
  collarFootprintMm,
  collarHeightMm,
} from "../../../src/features/constructor/geometry/collar";
import { buildRingGeometry } from "../../../src/features/constructor/geometry/ring";
import { stoneLiftMm } from "../../../src/features/constructor/geometry/stone";
import type { GeometryQuality } from "../../../src/features/constructor/geometry/types";
import { RING_SHAPES } from "../../../src/lib/constants";
import { makeConfig } from "./helpers";

const QUALITIES: GeometryQuality[] = ["high", "low"];
const DIAMETERS = [3, 4.5, 6];

describe("collar", () => {
  for (const shape of RING_SHAPES) {
    for (const quality of QUALITIES) {
      it(`${shape} (${quality}): valid mesh inside the budget, centred on the ribbon, for every seat`, () => {
        for (const [thickness, width, melt, bend] of [[0.5, 0.5, 0.3, 0], [0, 0, 0.8, 1], [1, 1, 1, 0.5]] as const) {
          const ring = buildRingGeometry(makeConfig({ shape, thickness, width, melt, bend }), quality);
          ring.anchors.forEach((anchor, slot) => {
            for (const diameter of DIAMETERS) {
              const label = `${shape} ${quality} slot ${slot} d=${diameter} t=${thickness} w=${width} b=${bend}`;
              const collar = buildCollarGeometry(ring.surface, anchor, diameter, quality);
              for (const value of collar.positions) expect(Number.isFinite(value), label).toBe(true);
              for (const value of collar.normals) expect(Number.isFinite(value), label).toBe(true);
              expect(collar.stats.vertexCount, label).toBeLessThanOrEqual(COLLAR_MAX_VERTICES[quality]);
              expect(collar.stats.vertexCount, label).toBe(
                1 + COLLAR_SEGMENTS[quality].around * COLLAR_SEGMENTS[quality].rings,
              );
              expect(collar.positions.length, label).toBe(collar.stats.vertexCount * 3);
              let maxIndex = 0;
              for (const index of collar.indices) maxIndex = Math.max(maxIndex, index);
              expect(maxIndex, label).toBeLessThan(collar.stats.vertexCount);

              // The middle of the collar is on the ribbon, under the seat.
              const from = anchor.position;
              const offset = Math.hypot(collar.center.x - from.x, collar.center.y - from.y, collar.center.z - from.z);
              expect(offset, `${label}: centre on the ribbon`).toBeLessThan(0.12);

              // The plateau stands collarHeight above the ribbon, along the seat normal.
              const top = {
                x: collar.positions[0] as number,
                y: collar.positions[1] as number,
                z: collar.positions[2] as number,
              };
              const rise =
                (top.x - from.x) * anchor.normal.x + (top.y - from.y) * anchor.normal.y + (top.z - from.z) * anchor.normal.z;
              expect(rise, `${label}: plateau height`).toBeGreaterThan(collar.heightMm - COLLAR.rimSinkMm - 0.35);
              expect(rise, `${label}: plateau height`).toBeLessThan(collar.heightMm + 0.35);

              // Nothing strays farther than footprint plus height from the seat.
              const reach = collarFootprintMm(diameter) + collarHeightMm(diameter) + 0.5;
              for (let v = 0; v < collar.positions.length; v += 3) {
                const distance = Math.hypot(
                  (collar.positions[v] as number) - from.x,
                  (collar.positions[v + 1] as number) - from.y,
                  (collar.positions[v + 2] as number) - from.z,
                );
                expect(distance, label).toBeLessThan(reach);
              }
            }
          });
        }
      });
    }
  }

  it("normals have unit length and face away from the ring axis at the top", () => {
    const ring = buildRingGeometry(makeConfig({ shape: "band" }), "high");
    const anchor = ring.anchors[0];
    if (!anchor) throw new Error("no seat");
    const collar = buildCollarGeometry(ring.surface, anchor, 4, "high");
    for (let v = 0; v < collar.normals.length; v += 3) {
      const length = Math.hypot(collar.normals[v] as number, collar.normals[v + 1] as number, collar.normals[v + 2] as number);
      expect(Math.abs(length - 1)).toBeLessThan(1e-3);
    }
    expect(collar.normals[1]).toBeGreaterThan(0.9);
  });

  it("the rim lies under the ribbon, so the skin meets it without a visible edge", () => {
    const ring = buildRingGeometry(makeConfig({ shape: "band" }), "high");
    const anchor = ring.anchors[0];
    if (!anchor) throw new Error("no seat");
    const { around, rings } = COLLAR_SEGMENTS.high;
    const collar = buildCollarGeometry(ring.surface, anchor, 4, "high");
    // Last ring of vertices: lifted by -rimSink, i.e. just below the surface.
    const rimStart = 1 + (rings - 1) * around;
    const rimHeights: number[] = [];
    for (let k = 0; k < around; k++) {
      const o = (rimStart + k) * 3;
      rimHeights.push(Math.hypot(collar.positions[o] as number, collar.positions[o + 1] as number));
    }
    // The centre of the band top is at the seat radius; the rim must not rise above it.
    const seatRadius = Math.hypot(anchor.position.x, anchor.position.y);
    expect(Math.max(...rimHeights)).toBeLessThanOrEqual(seatRadius + 1e-3);
  });

  it("is deterministic", () => {
    const ring = buildRingGeometry(makeConfig({ shape: "cluster", melt: 0.7 }), "high");
    const anchor = ring.anchors[1];
    if (!anchor) throw new Error("no seat");
    const a = buildCollarGeometry(ring.surface, anchor, 4.5, "high");
    const b = buildCollarGeometry(ring.surface, anchor, 4.5, "high");
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
    expect(Array.from(a.indices)).toEqual(Array.from(b.indices));
  });

  it("a bigger stone gets a bigger and higher collar, and the stone stands on it", () => {
    expect(collarFootprintMm(6)).toBeGreaterThan(collarFootprintMm(3));
    expect(collarHeightMm(6)).toBeGreaterThan(collarHeightMm(3));
    for (const d of DIAMETERS) {
      expect(stoneLiftMm("round", d)).toBeGreaterThan(collarHeightMm(d));
      // A cabochon base is sunk a little into the plateau.
      expect(stoneLiftMm("cabochon", d)).toBeLessThan(collarHeightMm(d));
      expect(stoneLiftMm("cabochon", d)).toBeGreaterThan(0);
    }
  });

  it("budget numbers are the ones of the task: 2500 (high) and 600 (low) vertices", () => {
    expect(COLLAR_MAX_VERTICES).toEqual({ high: 2500, low: 600 });
  });
});
