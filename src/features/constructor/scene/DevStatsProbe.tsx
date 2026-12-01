"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { updateDevStats } from "./devStatsStore";

/** Lives inside the Canvas and reads renderer.info after each frame. Development only. */
export default function DevStatsProbe() {
  const gl = useThree((state) => state.gl);
  useFrame(() => updateDevStats({ triangles: gl.info.render.triangles, calls: gl.info.render.calls }));
  return null;
}
