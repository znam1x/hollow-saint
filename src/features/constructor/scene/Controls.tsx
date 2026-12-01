"use client";

import { OrbitControls } from "@react-three/drei";
import { memo } from "react";

export const Controls = memo(function Controls() {
  return (
    <OrbitControls
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={32}
      maxDistance={110}
      minPolarAngle={Math.PI * 0.1}
      maxPolarAngle={Math.PI * 0.62}
    />
  );
});
