// Development-only numbers shared by the probe (inside the Canvas) and the overlay (outside).
// A tiny external store, no libraries. Only the dev components read it.

interface DevStatsSnapshot {
  triangles: number;
  calls: number;
  rebuildMs: number;
}

let snapshot: DevStatsSnapshot = { triangles: 0, calls: 0, rebuildMs: 0 };
const listeners = new Set<() => void>();

export function updateDevStats(patch: Partial<DevStatsSnapshot>): void {
  const next = { ...snapshot, ...patch };
  if (next.triangles === snapshot.triangles && next.calls === snapshot.calls && next.rebuildMs === snapshot.rebuildMs) {
    return;
  }
  snapshot = next;
  listeners.forEach((listener) => listener());
}

/** Called after a geometry rebuild. Deferred, because it runs while React renders. */
export function recordRebuild(ms: number): void {
  queueMicrotask(() => updateDevStats({ rebuildMs: ms }));
}

export function subscribeDevStats(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDevStats(): DevStatsSnapshot {
  return snapshot;
}
