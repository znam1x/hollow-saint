import { describe, expect, it } from "vitest";
import { INNER_RADIUS_MM, WIDTH_MM } from "../../../src/features/constructor/geometry/budgets";
import { buildRingGeometry } from "../../../src/features/constructor/geometry/ring";
import { SHAPE_DEFINITIONS } from "../../../src/features/constructor/geometry/shapes";
import { clusterLumpCount } from "../../../src/features/constructor/geometry/shapes/asymmetric";
import {
  BARREL_CHIP_DEPTH_MM,
  BARREL_WIDTH_MM,
  barrelCutRadius,
  barrelFacetCount,
  barrelPlanes,
} from "../../../src/features/constructor/geometry/shapes/barrel";
import {
  CROWN_MIN_THICKNESS_MM,
  CROWN_SEGMENTS,
  CROWN_SLOPE_DEG,
  crownBandMm,
  crownTeeth,
  crownToothCount,
} from "../../../src/features/constructor/geometry/shapes/crown";
import {
  HAMMER_THICKNESS_MM,
  HAMMER_WIDTH_MM,
  hammerDentDepthMm,
  hammerDentMm,
} from "../../../src/features/constructor/geometry/shapes/hammer";
import {
  MOLTEN_MIN_THICKNESS_MM,
  MOLTEN_RIBBON_MM,
  moltenBumpCount,
  moltenOpeningAngles,
  moltenOpeningCount,
} from "../../../src/features/constructor/geometry/shapes/molten";
import { GEOMETRY_QUALITY, FACET_PROFILE_POINTS } from "../../../src/features/constructor/geometry/budgets";
import { countPeaks, makeConfig, shapeInput } from "./helpers";

const MELTS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const SAMPLES = 2400;
const angles = Array.from({ length: SAMPLES }, (_, i) => (2 * Math.PI * i) / SAMPLES);

describe("hammer", () => {
  it("is 5-8 mm wide and 2.2-2.8 mm thick (2.0 before stage 3.4: dents and chips need the wall) for every slider value", () => {
    for (const t of [0, 0.5, 1]) {
      for (const w of [0, 0.5, 1]) {
        const frame = SHAPE_DEFINITIONS.hammer.frame(0.3, shapeInput(t, w, 0));
        expect(frame.width).toBeGreaterThanOrEqual(HAMMER_WIDTH_MM.min - 1e-9);
        expect(frame.width).toBeLessThanOrEqual(HAMMER_WIDTH_MM.max + 1e-9);
        expect(frame.thickness).toBeGreaterThanOrEqual(HAMMER_THICKNESS_MM.min - 1e-9);
        expect(frame.thickness).toBeLessThanOrEqual(HAMMER_THICKNESS_MM.max + 1e-9);
      }
    }
    expect(SHAPE_DEFINITIONS.hammer.frame(0, shapeInput(0, 0, 0)).width).toBe(5);
    expect(SHAPE_DEFINITIONS.hammer.frame(0, shapeInput(1, 1, 0)).width).toBe(8);
  });

  it("dents are 0.2-0.5 mm deep; melt sets the amplitude", () => {
    // Dents only: the bevel and the micro chips are tested on their own (stage34.test.ts).
    const displace = (theta: number, v: number, input: { melt: number }) => hammerDentMm(theta, v, input.melt);
    for (const melt of MELTS) {
      const input = shapeInput(0.5, 0.5, melt);
      let deepest = 0;
      let highest = -Infinity;
      for (const theta of angles) {
        for (const v of [-3, -1.5, 0, 1.5, 3]) {
          const d = displace(theta, v, input);
          deepest = Math.min(deepest, d);
          highest = Math.max(highest, d);
        }
      }
      expect(highest, `melt ${melt}: nothing rises above the surface`).toBeLessThanOrEqual(1e-12);
      expect(-deepest, `melt ${melt}`).toBeGreaterThanOrEqual(0.2 - 1e-9);
      expect(-deepest, `melt ${melt}`).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(-deepest).toBeCloseTo(hammerDentDepthMm(melt), 6);
    }
  });

  it("dents change slowly along the ring (low frequency)", () => {
    const input = shapeInput(0.5, 0.5, 1);
    const step = (2 * Math.PI) / SAMPLES;
    let steepest = 0;
    for (let i = 1; i < SAMPLES; i++) {
      const a = hammerDentMm(angles[i - 1] as number, 0, input.melt);
      const b = hammerDentMm(angles[i] as number, 0, input.melt);
      steepest = Math.max(steepest, Math.abs(b - a) / step);
    }
    // 0.5 mm over about a quarter of a turn at most: well under 2 mm per radian.
    expect(steepest).toBeLessThan(2);
  });
});

describe("barrel", () => {
  it("is 7-10 mm wide", () => {
    for (const w of [0, 0.5, 1]) {
      const frame = SHAPE_DEFINITIONS.barrel.frame(0, shapeInput(0.5, w, 0));
      expect(frame.width).toBeGreaterThanOrEqual(BARREL_WIDTH_MM.min - 1e-9);
      expect(frame.width).toBeLessThanOrEqual(BARREL_WIDTH_MM.max + 1e-9);
    }
    expect(SHAPE_DEFINITIONS.barrel.frame(0, shapeInput(0.5, 1, 0)).width).toBe(10);
  });

  it("has 12-16 faces whatever melt is, and all of them are visible", () => {
    const seen = new Set<number>();
    for (const melt of MELTS) {
      const count = barrelFacetCount(melt);
      seen.add(count);
      expect(count).toBeGreaterThanOrEqual(12);
      expect(count).toBeLessThanOrEqual(16);
      const outer = INNER_RADIUS_MM + 2.2;
      const planes = barrelPlanes(outer, melt);
      expect(planes).toHaveLength(count);
      // A face is visible when it is the one that sets the radius somewhere.
      const visible = new Set<number>();
      for (const theta of angles) {
        const radius = barrelCutRadius(theta, planes, outer);
        planes.forEach((plane, index) => {
          const c = Math.cos(theta - plane.angle);
          if (c > 0.2 && Math.abs(plane.distance / c - radius) < 1e-9) visible.add(index);
        });
      }
      expect(visible.size, `melt ${melt}`).toBe(count);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([12, 13, 14, 15, 16]);
  });

  it("chips are 0.3-0.6 mm deep and uneven", () => {
    for (const melt of [0, 0.5, 1]) {
      const outer = INNER_RADIUS_MM + 2.2;
      const depths = barrelPlanes(outer, melt).map((plane) => outer - plane.distance);
      for (const depth of depths) {
        expect(depth).toBeGreaterThanOrEqual(BARREL_CHIP_DEPTH_MM.min - 1e-9);
        expect(depth).toBeLessThanOrEqual(BARREL_CHIP_DEPTH_MM.max + 1e-9);
      }
      expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(0.1);
    }
  });

  it("the cut radius is mirror-symmetric", () => {
    for (const melt of [0, 0.3, 0.6, 1]) {
      const outer = INNER_RADIUS_MM + 2.2;
      const planes = barrelPlanes(outer, melt);
      for (const theta of angles) {
        expect(barrelCutRadius(-theta, planes, outer)).toBeCloseTo(barrelCutRadius(theta, planes, outer), 9);
      }
    }
  });

  it("never reaches the inner surface", () => {
    for (const thickness of [0, 1]) {
      const { positions } = buildRingGeometry(makeConfig({ shape: "barrel", thickness, melt: 1 }), "high");
      let innermost = Infinity;
      for (let v = 0; v < positions.length; v += 3) {
        innermost = Math.min(innermost, Math.hypot(positions[v] as number, positions[v + 1] as number));
      }
      expect(innermost).toBeCloseTo(INNER_RADIUS_MM, 3);
    }
  });
});

/** Highest axial coordinate of every ring of a crown, read from the finished mesh. */
function crownEdge(positions: Float32Array): number[] {
  const edge = Array.from({ length: CROWN_SEGMENTS }, () => -Infinity);
  for (let v = 0; v < positions.length; v += 3) {
    const x = positions[v] as number;
    const y = positions[v + 1] as number;
    let theta = Math.atan2(x, y);
    if (theta < 0) theta += 2 * Math.PI;
    const ring = Math.round((theta * CROWN_SEGMENTS) / (2 * Math.PI));
    const index = ring % CROWN_SEGMENTS;
    if (Math.abs(theta - (2 * Math.PI * ring) / CROWN_SEGMENTS) > 1e-4) continue;
    edge[index] = Math.max(edge[index] as number, positions[v + 2] as number);
  }
  return edge;
}

describe("crown", () => {
  it("uses the same grid in both qualities (so the teeth are the same)", () => {
    const rings = GEOMETRY_QUALITY.low.facetSegments * (SHAPE_DEFINITIONS.crown.facetDensity ?? 1);
    expect(rings).toBe(CROWN_SEGMENTS);
    expect(GEOMETRY_QUALITY.high.facetSegments * (SHAPE_DEFINITIONS.crown.facetDensity ?? 1)).toBe(CROWN_SEGMENTS);
    expect(FACET_PROFILE_POINTS).toBe(10);
  });

  for (const melt of MELTS) {
    it(`melt ${melt}: 7-9 teeth, slopes 25-40 degrees, tips up to 40% of the width, gaps between teeth`, () => {
      for (const width of [0, 0.5, 1]) {
        const config = makeConfig({ shape: "crown", width, melt, thickness: 0.5 });
        const input = shapeInput(0.5, width, melt);
        const teeth = crownTeeth(input);
        const { baseMm, maxToothMm } = crownBandMm(input.widthMm);
        expect(teeth).toHaveLength(crownToothCount(melt));
        expect(teeth.length).toBeGreaterThanOrEqual(7);
        expect(teeth.length).toBeLessThanOrEqual(9);

        const { positions } = buildRingGeometry(config, "high");
        const edge = crownEdge(positions);
        for (const z of edge) expect(Number.isFinite(z)).toBe(true);
        const baseTop = baseMm / 2;
        const heights = edge.map((z) => z - baseTop);

        // Tips: strict local maxima of the edge, counted on the finished mesh.
        expect(countPeaks(heights.map((h) => (h > 1e-6 ? h : 0))), `w=${width}`).toBe(teeth.length);
        expect(Math.max(...heights)).toBeLessThanOrEqual(maxToothMm + 1e-6);
        expect(Math.max(...heights) + baseMm).toBeLessThanOrEqual(input.widthMm + 1e-6);

        // Face slopes, measured between neighbouring rings at the middle of the profile.
        const radius = INNER_RADIUS_MM + input.thicknessMm / 2;
        const run = (2 * Math.PI * radius) / CROWN_SEGMENTS;
        let slopes = 0;
        for (let i = 0; i < CROWN_SEGMENTS; i++) {
          const rise = Math.abs((edge[(i + 1) % CROWN_SEGMENTS] as number) - (edge[i] as number));
          if (rise < 1e-6) continue;
          const degrees = (Math.atan2(rise, run) * 180) / Math.PI;
          expect(degrees, `w=${width} ring ${i}`).toBeGreaterThanOrEqual(CROWN_SLOPE_DEG.min);
          expect(degrees, `w=${width} ring ${i}`).toBeLessThanOrEqual(CROWN_SLOPE_DEG.max);
          slopes++;
        }
        expect(slopes).toBeGreaterThan(0);

        // Gaps: between two teeth the edge is back on the base band for at least two steps.
        let longestFlatRun = 0;
        let flat = 0;
        for (let i = 0; i < 2 * CROWN_SEGMENTS; i++) {
          flat = (heights[i % CROWN_SEGMENTS] as number) < 1e-6 ? flat + 1 : 0;
          longestFlatRun = Math.max(longestFlatRun, flat);
        }
        expect(longestFlatRun, `w=${width}`).toBeGreaterThanOrEqual(2);
        const gaps = heights.filter((h) => h < 1e-6).length;
        expect(gaps).toBeGreaterThanOrEqual(2 * teeth.length);

        // Teeth differ in height.
        const tips = teeth.map((tooth) => tooth.heightMm);
        expect(Math.max(...tips) - Math.min(...tips)).toBeGreaterThan(0);
      }
    });
  }

  it("has no outward protrusions: nothing is farther from the axis than the band", () => {
    for (const thickness of [0, 0.5, 1]) {
      const { positions } = buildRingGeometry(makeConfig({ shape: "crown", thickness, width: 1, melt: 1 }), "high");
      const outer = INNER_RADIUS_MM + Math.max(CROWN_MIN_THICKNESS_MM, 1.2 + 2 * thickness);
      let farthest = 0;
      for (let v = 0; v < positions.length; v += 3) {
        farthest = Math.max(farthest, Math.hypot(positions[v] as number, positions[v + 1] as number));
      }
      expect(farthest).toBeLessThanOrEqual(outer + 1e-4);
    }
  });

  it("puts the stone seats on the middle of the base band, not on the teeth", () => {
    const config = makeConfig({ shape: "crown", width: 0.6, melt: 0.5 });
    const { anchors } = buildRingGeometry(config, "high");
    for (const anchor of anchors) expect(Math.abs(anchor.position.z)).toBeLessThan(1e-4);
  });
});

describe("cluster", () => {
  it("has 4-6 lumps, counted on the thickness along the ring", () => {
    for (const melt of MELTS) {
      const thickness = angles.map((theta) => SHAPE_DEFINITIONS.cluster.frame(theta, shapeInput(0.5, 0.5, melt)).thickness);
      const count = clusterLumpCount(melt);
      expect(count).toBeGreaterThanOrEqual(4);
      expect(count).toBeLessThanOrEqual(6);
      expect(countPeaks(thickness), `melt ${melt}`).toBe(count);
    }
  });

  it("lumps have different sizes", () => {
    const thickness = angles.map((theta) => SHAPE_DEFINITIONS.cluster.frame(theta, shapeInput(0.5, 0.5, 1)).thickness);
    const peaks = thickness.filter((value, i) => {
      const before = thickness[(i + SAMPLES - 1) % SAMPLES] as number;
      const after = thickness[(i + 1) % SAMPLES] as number;
      return value > before && value >= after;
    });
    expect(Math.max(...peaks) - Math.min(...peaks)).toBeGreaterThan(0.1);
  });

  it("melt changes the shape more than any other slider", () => {
    const spread = (thickness01: number, width01: number, melt: number) => {
      const values = angles.map((theta) => SHAPE_DEFINITIONS.cluster.frame(theta, shapeInput(thickness01, width01, melt)).width);
      return (Math.max(...values) - Math.min(...values)) / Math.max(...values);
    };
    const meltChange = spread(0.5, 0.5, 1) - spread(0.5, 0.5, 0);
    const widthChange = Math.abs(spread(0.5, 1, 0.5) - spread(0.5, 0, 0.5));
    expect(meltChange).toBeGreaterThan(0.2);
    expect(meltChange).toBeGreaterThan(widthChange * 3);
  });
});

describe("molten", () => {
  it("keeps a wall of at least 1.7 mm (1.4 mm plus the deepest pore) at every ring angle", () => {
    for (const thickness of [0, 0.5, 1]) {
      for (const melt of [0, 0.5, 1]) {
        for (const asymmetry of [0, 0.6, 1]) {
          const values = angles.map((theta) => SHAPE_DEFINITIONS.molten.frame(theta, shapeInput(thickness, 0.5, melt, asymmetry)).thickness);
          expect(Math.min(...values), `t=${thickness} m=${melt} a=${asymmetry}`).toBeGreaterThanOrEqual(MOLTEN_MIN_THICKNESS_MM - 1e-9);
        }
      }
    }
    expect(MOLTEN_RIBBON_MM.min).toBeCloseTo(1.7, 9);
  });

  it("has 5-8 bumps from melt 0.4 on, counted on the thickness along the ring", () => {
    const seen = new Set<number>();
    for (const melt of MELTS) {
      const count = moltenBumpCount(melt);
      seen.add(count);
      expect(count).toBeGreaterThanOrEqual(5);
      expect(count).toBeLessThanOrEqual(8);
      if (melt < 0.4) continue;
      // Symmetric setting: the slow lopsided swell of asymmetry would add its own peaks.
      const values = angles.map((theta) => SHAPE_DEFINITIONS.molten.frame(theta, shapeInput(0.5, 0.5, melt, 0)).thickness);
      expect(countPeaks(values), `melt ${melt}`).toBe(count);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([5, 6, 7, 8]);
  });

  it("has one or two openings from melt 0.4 on, where the ribbon is narrow", () => {
    for (const melt of MELTS) {
      const openings = moltenOpeningAngles(melt, 0.6);
      expect(openings).toHaveLength(moltenOpeningCount(melt));
      expect(openings.length).toBeGreaterThanOrEqual(1);
      expect(openings.length).toBeLessThanOrEqual(2);
      if (melt < 0.4) continue;
      const input = shapeInput(0.5, 0.8, melt);
      const widest = Math.max(...angles.map((theta) => SHAPE_DEFINITIONS.molten.frame(theta, input).width));
      for (const angle of openings) {
        expect(SHAPE_DEFINITIONS.molten.frame(angle, input).width, `melt ${melt}`).toBeLessThan(0.5 * widest);
      }
    }
  });

  it("has no drops any more: the mesh is just the ribbon grid", () => {
    const molten = buildRingGeometry(makeConfig({ shape: "molten" }), "high");
    expect(molten.stats.vertexCount).toBe(GEOMETRY_QUALITY.high.pathSegments * GEOMETRY_QUALITY.high.profilePoints);
  });

  it("keeps the width inside the allowed range", () => {
    for (const width of [0, 1]) {
      for (const theta of angles) {
        const frame = SHAPE_DEFINITIONS.molten.frame(theta, shapeInput(0.5, width, 1));
        expect(frame.width).toBeLessThanOrEqual(WIDTH_MM.max);
      }
    }
  });
});
