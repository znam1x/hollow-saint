// The 3D scene (a separate chunk) registers a function that renders one frame and returns it as
// a PNG. The panel calls it without importing three.js. Browser only.

export const SNAPSHOT_BACKGROUND = "#0B0F12";

type CaptureFn = () => Promise<Blob | null>;

let current: CaptureFn | null = null;

export function registerCapture(fn: CaptureFn | null): void {
  current = fn;
}

/** A PNG of the current view on the dark background, or null when no scene is running. */
export function captureRing(): Promise<Blob | null> {
  return current ? current() : Promise.resolve(null);
}

/** File name of a saved image: hollow-saint-<shape>-<metal>.png */
export function snapshotFileName(shape: string, metal: string): string {
  const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `hollow-saint-${clean(shape)}-${clean(metal)}.png`;
}
