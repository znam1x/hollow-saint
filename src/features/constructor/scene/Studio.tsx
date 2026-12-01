"use client";

import { ContactShadows } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo } from "react";
import { MAX_INNER_RADIUS_MM, THICKNESS_MM } from "../geometry/budgets";
import { createStudioEnvironment } from "./studioEnvironment";

const FLOOR_Y = -(MAX_INNER_RADIUS_MM + THICKNESS_MM.max + 1.5);

/**
 * Procedural studio: soft boxes baked once into the environment map (synchronously, so the
 * first frame already has correct light), plus a cheap static contact shadow.
 * Nothing is downloaded.
 */
export const Studio = memo(function Studio() {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const environment = useMemo(() => createStudioEnvironment(gl), [gl]);

  useEffect(() => {
    invalidate();
    return () => environment.dispose();
  }, [environment, invalidate]);

  // `?bare=1` drops the floor shadow: scripts/render-hero.ts uses it to render the ring on a transparent background.
  const bare = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("bare");

  return (
    <>
      <primitive object={environment.texture} attach="environment" />
      {bare ? null : <ContactShadows
        position={[0, FLOOR_Y, 0]}
        opacity={0.55}
        scale={44}
        blur={2.6}
        far={16}
        resolution={256}
        frames={1}
        color="#000000"
      />}
    </>
  );
});
