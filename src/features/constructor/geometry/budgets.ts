// Every geometry number lives here: dimensions (millimetres), quality settings and budgets.

import { UK_RING_INNER_DIAMETER_MM, UK_REFERENCE_DIAMETER_MM, type UkRingSize } from "@/lib/constants";
import type { GeometryQuality } from "./types";

/**
 * Reference size M (17.3 mm). The inner radius depends on the UK size only (see
 * `innerRadiusMm`), never on the shape. Shapes use this reference radius for rough
 * arc-length scaling, which is fine for every size.
 */
export const INNER_DIAMETER_MM = UK_REFERENCE_DIAMETER_MM;
export const INNER_RADIUS_MM = INNER_DIAMETER_MM / 2;

/** Inner radius (mm) of a UK size. */
export function innerRadiusMm(size: UkRingSize): number {
  return UK_RING_INNER_DIAMETER_MM[size] / 2;
}
/** The biggest inner radius (size Z): the floor and the camera are placed with it. */
export const MAX_INNER_RADIUS_MM = UK_RING_INNER_DIAMETER_MM.Z / 2;

/**
 * Engraving: raised pixels on the inner face, centred at the bottom of the ring. Lengths in mm.
 * The relief is thin (0.08 mm), so the inner diameter changes by 0.16 mm at most under the text.
 */
export const ENGRAVING = {
  /** Preferred pixel size: text 2.8 mm tall. */
  pixelMm: 0.4,
  /** Never smaller than this: below it the text is too small to read, so it is not built. */
  minPixelMm: 0.12,
  /** The text covers at most this share of the inner circumference. */
  maxArcShare: 0.6,
  /** The text is at most this share of the width of the inner face. */
  faceShare: 0.8,
  /** How far from the smallest radius the surface still counts as the inner face. */
  faceToleranceMm: 0.08,
  reliefMm: 0.08,
  /** The base of a pixel sinks into the metal, so there is no gap. */
  sinkMm: 0.03,
  /** A pixel fills this share of its cell: a thin gap keeps the font readable. */
  fill: 0.88,
} as const;

/** Patina colouring (see patina.ts). All values are unitless 0..1 shares. */
export const PATINA = {
  /** The darkest brightness factor, in the deepest hollow. */
  dark: 0.2,
  /** Angular bins used to find the ridge height at each angle. */
  angleBins: 360,
  /** Share of the height range that stays dark. */
  heightLow: 0.55,
  /** Share of the facing range that stays dark (facing = how much the normal points outwards). */
  facingLow: 0.2,
  /** Share of the light that comes from the height; the rest comes from the normal. */
  heightWeight: 0.55,
} as const;

export const THICKNESS_MM = { min: 1.2, max: 3.2 } as const;
export const WIDTH_MM = { min: 2, max: 10 } as const;

/** Lower limit of a profile width after a shape has narrowed it (necks, openings). */
export const MIN_PROFILE_WIDTH_MM = 0.8;

/** Wave bend: the centre line moves along the ring axis as amplitude * sin(waves * theta). */
export const BEND = { waves: 3, amplitudeMm: 1.5 } as const;
/** At bend = 1 the inner diameter may differ from 17.3 mm by at most this much. */
export const MAX_BEND_INNER_DEVIATION_MM = 0.8;

interface QualitySettings {
  /** Samples along the circle (smooth shapes). */
  pathSegments: number;
  /** Samples around the profile (smooth shapes). */
  profilePoints: number;
  /** Flat segments around the circle (facet). */
  facetSegments: number;
  /** Segments around a stone. */
  stoneSegments: number;
}

export const GEOMETRY_QUALITY: Record<GeometryQuality, QualitySettings> = {
  high: { pathSegments: 240, profilePoints: 96, facetSegments: 24, stoneSegments: 32 },
  low: { pathSegments: 96, profilePoints: 40, facetSegments: 24, stoneSegments: 16 },
};

/** The faceted profile is a fixed polygon (see profile.ts). */
export const FACET_PROFILE_POINTS = 10;

interface GeometryBudget {
  maxVertices: number;
  maxTriangles: number;
}

export const GEOMETRY_BUDGET: Record<GeometryQuality, GeometryBudget> = {
  high: { maxVertices: 30_000, maxTriangles: 60_000 },
  low: { maxVertices: 8_000, maxTriangles: 16_000 },
};

/** Wall of the ribbon never gets thinner than this (mm), whatever the deformation and details. */
export const MIN_WALL_MM = 1.4;

/**
 * Surface details (mm). Every detail is a smooth dent or relief: the radius of curvature is far
 * above 0.1 mm, so nothing needs more than polishing.
 */
export const DETAILS = {
  /** Micro chips of hammer, barrel and crown. */
  chipDepthMm: { min: 0.1, max: 0.2 },
  /** Pores of molten and cluster; they appear at melt >= 0.4. */
  poreDepthMm: { min: 0.1, max: 0.3 },
  poreMinMelt: 0.4,
  /** Relief on one side of the ribbon. */
  reliefDepthMm: { min: 0.1, max: 0.2 },
  /** The smallest radius of curvature a detail may have. */
  minCurvatureRadiusMm: 0.1,
} as const;

/** Stones. Ratios are fractions of the diameter. */
export const STONE_DIMENSIONS = {
  tableRatio: 0.56,
  crownRatio: 0.17,
  girdleRatio: 0.04,
  pavilionRatio: 0.43,
  /** How far a round stone is lifted along the anchor normal (the pavilion sinks into the metal). */
  roundLiftRatio: 0.06,
  /** A cabochon base plane lies this far below the top of the collar (negative = sunk in). */
  cabochonLiftRatio: -0.06,
  /** Neighbouring collars keep this share of the distance between their seats. */
  clearance: 0.92,
} as const;

/**
 * Cast collar under a stone: a smooth skin that rises from the ribbon. Lengths in mm,
 * ratios are fractions of the stone diameter.
 */
export const COLLAR = {
  /** Footprint radius = footprintRatio * diameter + footprintBaseMm (the stone overlaps the rim). */
  footprintRatio: 0.62,
  footprintBaseMm: 0.5,
  /** Height above the ribbon = heightRatio * diameter + heightBaseMm. */
  heightRatio: 0.26,
  heightBaseMm: 0.15,
  /** Share of the footprint radius that stays flat before the skin falls back to the ribbon. */
  plateau: 0.5,
  /** The rim lies this far under the ribbon, so it never z-fights with it. */
  rimSinkMm: 0.03,
  /** The footprint never reaches closer than this share of the free ribbon width to its edge. */
  edgeMargin: 0.85,
  minHalfWidthMm: 0.6,
} as const;

/** Collar mesh resolution: `around` segments, `rings` rings from the centre to the rim. */
export const COLLAR_SEGMENTS: Record<GeometryQuality, { around: number; rings: number }> = {
  high: { around: 48, rings: 40 },
  low: { around: 20, rings: 12 },
};

/** Vertices per collar. */
export const COLLAR_MAX_VERTICES: Record<GeometryQuality, number> = { high: 2_500, low: 600 };
