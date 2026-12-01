"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { lazy, memo, Suspense, useEffect, useMemo, useRef } from "react";
import { Color, type Group } from "three";
import { registerCapture, SNAPSHOT_BACKGROUND } from "../captureRegistry";
import { isTouchDevice } from "../device";
import { Controls } from "./Controls";
import { RingMesh } from "./RingMesh";
import { Studio } from "./Studio";

const IS_DEV = process.env.NODE_ENV === "development";
// Development only; behind a build-time constant, so production does not ship it.
const DevStatsProbe = IS_DEV ? lazy(() => import("./DevStatsProbe")) : null;
const TURNTABLE_SPEED = 0.45; // radians per second

const Turntable = memo(function Turntable({ spinning }: { spinning: boolean }) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (spinning && group.current) group.current.rotation.y += delta * TURNTABLE_SPEED;
  });
  return (
    <group ref={group}>
      <RingMesh />
    </group>
  );
});

/** Lets the "Save image" button render one frame on a dark background and take it as a PNG. */
function CaptureBridge() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    registerCapture(
      () =>
        new Promise((resolve) => {
          const previous = scene.background;
          scene.background = new Color(SNAPSHOT_BACKGROUND);
          // Render and read the canvas in the same task, so the buffer still holds this frame.
          gl.render(scene, camera);
          gl.domElement.toBlob((blob) => {
            scene.background = previous;
            invalidate();
            resolve(blob);
          }, "image/png");
        }),
    );
    return () => registerCapture(null);
  }, [gl, scene, camera, invalidate]);
  return null;
}

/** Calls `onReady` two animation frames after the scene has mounted (the product page and the thumbnail script use it). */
function ReadySignal({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(onReady);
    });
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

interface RingSceneProps {
  turntable: boolean;
  onReady?: () => void;
}

/** The whole 3D scene. Loaded only in the browser (see ConstructorViewport). */
export default function RingScene({ turntable, onReady }: RingSceneProps) {
  // Cap the pixel ratio: lower on touch screens.
  const dpr = useMemo<[number, number]>(
    () => (isTouchDevice() ? [1, 1.5] : [1, 2]),
    [],
  );

  return (
    <Canvas
      frameloop={turntable ? "always" : "demand"}
      dpr={dpr}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ position: [34, 20, 46], fov: 28, near: 5, far: 400 }}
    >
      <Studio />
      <Turntable spinning={turntable} />
      <Controls />
      <CaptureBridge />
      {onReady ? <ReadySignal onReady={onReady} /> : null}
      {DevStatsProbe ? (
        <Suspense fallback={null}>
          <DevStatsProbe />
        </Suspense>
      ) : null}
    </Canvas>
  );
}
