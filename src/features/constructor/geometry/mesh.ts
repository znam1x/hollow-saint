import type { MeshData } from "./types";

/** Area-weighted smooth normals for an indexed mesh. */
export function smoothNormals(positions: Float32Array, indices: ArrayLike<number>): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = (indices[t] as number) * 3;
    const b = (indices[t + 1] as number) * 3;
    const c = (indices[t + 2] as number) * 3;
    const e1x = (positions[b] as number) - (positions[a] as number);
    const e1y = (positions[b + 1] as number) - (positions[a + 1] as number);
    const e1z = (positions[b + 2] as number) - (positions[a + 2] as number);
    const e2x = (positions[c] as number) - (positions[a] as number);
    const e2y = (positions[c + 1] as number) - (positions[a + 1] as number);
    const e2z = (positions[c + 2] as number) - (positions[a + 2] as number);
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    normals[a] = (normals[a] as number) + nx;
    normals[a + 1] = (normals[a + 1] as number) + ny;
    normals[a + 2] = (normals[a + 2] as number) + nz;
    normals[b] = (normals[b] as number) + nx;
    normals[b + 1] = (normals[b + 1] as number) + ny;
    normals[b + 2] = (normals[b + 2] as number) + nz;
    normals[c] = (normals[c] as number) + nx;
    normals[c + 1] = (normals[c + 1] as number) + ny;
    normals[c + 2] = (normals[c + 2] as number) + nz;
  }
  for (let v = 0; v < normals.length; v += 3) {
    const x = normals[v] as number;
    const y = normals[v + 1] as number;
    const z = normals[v + 2] as number;
    const length = Math.hypot(x, y, z) || 1;
    normals[v] = x / length;
    normals[v + 1] = y / length;
    normals[v + 2] = z / length;
  }
  return normals;
}

/** Flat shading: every triangle gets its own three vertices and one face normal. */
export function flatShaded(source: ArrayLike<number>, triangleIds: ArrayLike<number>): MeshData {
  const vertexCount = triangleIds.length;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(vertexCount);
  for (let t = 0; t < vertexCount; t += 3) {
    for (let k = 0; k < 3; k++) {
      const from = (triangleIds[t + k] as number) * 3;
      positions[(t + k) * 3] = source[from] as number;
      positions[(t + k) * 3 + 1] = source[from + 1] as number;
      positions[(t + k) * 3 + 2] = source[from + 2] as number;
      indices[t + k] = t + k;
    }
    const e1x = (positions[(t + 1) * 3] as number) - (positions[t * 3] as number);
    const e1y = (positions[(t + 1) * 3 + 1] as number) - (positions[t * 3 + 1] as number);
    const e1z = (positions[(t + 1) * 3 + 2] as number) - (positions[t * 3 + 2] as number);
    const e2x = (positions[(t + 2) * 3] as number) - (positions[t * 3] as number);
    const e2y = (positions[(t + 2) * 3 + 1] as number) - (positions[t * 3 + 1] as number);
    const e2z = (positions[(t + 2) * 3 + 2] as number) - (positions[t * 3 + 2] as number);
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    for (let k = 0; k < 3; k++) {
      normals[(t + k) * 3] = nx;
      normals[(t + k) * 3 + 1] = ny;
      normals[(t + k) * 3 + 2] = nz;
    }
  }
  return { positions, normals, indices };
}
