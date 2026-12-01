import { describe, expect, it } from "vitest";
import { buildRingGeometry } from "@/features/constructor/geometry/ring";
import { RING_SHAPES } from "@/lib/constants";
import { makeConfig } from "./helpers";

const CORNERS = [0, 1];
/** Longest allowed triangle edge. The widest cross-section is 10 mm across; a spike would be longer. */
const MAX_EDGE_MM = 12;

describe("buildRingGeometry: all 16 parameter corners (thickness, width, melt, bend) of every shape", () => {
  for (const shape of RING_SHAPES) {
    it(`${shape}: no folded triangles and no spikes`, () => {
      for (const thickness of CORNERS)
        for (const width of CORNERS)
          for (const melt of CORNERS)
            for (const bend of CORNERS) {
              const { positions, normals, indices } = buildRingGeometry(
                makeConfig({ shape, thickness, width, melt, bend }),
                "high",
              );
              let folded = 0;
              let longest = 0;
              for (let t = 0; t < indices.length; t += 3) {
                const ids = [indices[t] as number, indices[t + 1] as number, indices[t + 2] as number];
                const p = ids.map((i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]] as number[]);
                const e1 = [p[1]![0]! - p[0]![0]!, p[1]![1]! - p[0]![1]!, p[1]![2]! - p[0]![2]!];
                const e2 = [p[2]![0]! - p[0]![0]!, p[2]![1]! - p[0]![1]!, p[2]![2]! - p[0]![2]!];
                const face = [
                  e1[1]! * e2[2]! - e1[2]! * e2[1]!,
                  e1[2]! * e2[0]! - e1[0]! * e2[2]!,
                  e1[0]! * e2[1]! - e1[1]! * e2[0]!,
                ];
                const n = ids[0]! * 3;
                const dot = face[0]! * (normals[n] as number) + face[1]! * (normals[n + 1] as number) + face[2]! * (normals[n + 2] as number);
                if (dot < 0) folded++;
                longest = Math.max(longest, Math.hypot(e1[0]!, e1[1]!, e1[2]!), Math.hypot(e2[0]!, e2[1]!, e2[2]!));
              }
              const label = `t${thickness} w${width} m${melt} b${bend}`;
              expect(folded, `${shape} ${label}: folded triangles`).toBe(0);
              expect(longest, `${shape} ${label}: longest edge`).toBeLessThan(MAX_EDGE_MM);
            }
    });
  }
});

