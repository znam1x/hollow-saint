export type GeometryQuality = "high" | "low";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Where the stone sits: a point on the outer surface and the outward direction there. */
export interface RingAnchor {
  position: Vec3;
  normal: Vec3;
}

interface GeometryStats {
  vertexCount: number;
  triangleCount: number;
}

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

/**
 * The outer surface of the ring in a form the collar can sample: the vertex grid before any
 * duplication for flat shading. Ring `i` has `points` vertices, three numbers each.
 */
export interface RingSurface {
  grid: Float32Array;
  points: number;
  rings: number;
  /** Ring angles (radians). Ring i lies at 2π·i/rings. */
  angles: Float64Array;
  /** Per ring: index of the highest profile point. */
  topIndex: Int32Array;
  /** The bend the grid was built with (0..1). */
  bend: number;
}

export interface RingGeometryData extends MeshData {
  /** The main seat: the top of a symmetric ring, the highest point of an asymmetric one. */
  anchor: RingAnchor;
  /** Seats for stones, indexed by slot: always six. */
  anchors: RingAnchor[];
  surface: RingSurface;
  stats: GeometryStats;
}

export interface StoneGeometryData extends MeshData {
  stats: GeometryStats;
}
