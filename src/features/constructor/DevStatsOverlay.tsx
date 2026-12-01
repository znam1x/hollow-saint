"use client";

import { useSyncExternalStore } from "react";
import { getDevStats, subscribeDevStats } from "./scene/devStatsStore";
import { useConstructorStore } from "./store";

/** Numbers over the viewport. Development only: it is loaded lazily and never in production. */
export default function DevStatsOverlay() {
  const stats = useSyncExternalStore(subscribeDevStats, getDevStats, getDevStats);
  const bend = useConstructorStore((state) => state.config.bend);
  const asymmetry = useConstructorStore((state) => state.config.asymmetry);
  const stoneCount = useConstructorStore((state) => state.config.stones.length);
  return (
    <dl
      aria-hidden="true"
      className="pointer-events-none absolute bottom-3 left-3 border border-hairline bg-bg px-3 py-2 font-mono text-[0.7rem] tabular-nums text-muted"
    >
      <div>bend {bend.toFixed(2)}</div>
      <div>asymmetry {asymmetry.toFixed(2)}</div>
      <div>stones {stoneCount}</div>
      <div>triangles (total) {stats.triangles.toLocaleString("en-GB")}</div>
      <div>draw calls {stats.calls}</div>
      <div>rebuild {stats.rebuildMs.toFixed(1)} ms</div>
    </dl>
  );
}
