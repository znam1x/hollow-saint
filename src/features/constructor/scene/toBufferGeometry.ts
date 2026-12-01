import { BufferAttribute, BufferGeometry } from "three";
import type { MeshData } from "../geometry/types";

/** `colors` (optional) are RGB triples per vertex; the material must have vertexColors on. */
export function toBufferGeometry(data: MeshData, colors?: Float32Array): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(data.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(data.normals, 3));
  if (colors) geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setIndex(new BufferAttribute(data.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
