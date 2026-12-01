// Small browser checks for the mobile mode. They run in the browser only (never on the server).

/** True when the viewport is narrower than 768 px (the panel becomes an accordion). */
export function isNarrowViewport(): boolean {
  return window.matchMedia("(max-width: 767px)").matches;
}

/** True on touch screens (the 3D scene then uses a lower pixel ratio). */
export function isTouchDevice(): boolean {
  return window.matchMedia("(pointer: coarse)").matches;
}

/** Cores at or below this count make a phone "weak": no turntable. */
const WEAK_CORES = 4;

/** A phone or tablet with few CPU cores: the turntable button is hidden and the spin stays off. */
export function isWeakMobile(): boolean {
  const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : WEAK_CORES + 1;
  return (isTouchDevice() || isNarrowViewport()) && cores <= WEAK_CORES;
}
