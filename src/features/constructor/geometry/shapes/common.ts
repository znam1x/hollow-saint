import type { ProfileFrame } from "../profile";

export interface ShapeInput {
  thicknessMm: number;
  widthMm: number;
  /** Raw 0..1 values from the config. */
  thickness01: number;
  width01: number;
  melt: number;
  /** 0..1: twist slider; only molten uses it. */
  twist: number;
  /** 0..1: how different the two sides of an asymmetric shape are (symmetric shapes ignore it). */
  asymmetry: number;
}

export interface ShapeFrame extends ProfileFrame {
  /** Axial offset of the whole profile. */
  shiftV: number;
}

/**
 * Where the six stone seats sit: on the arc around `center`, `spacing` radians apart. The
 * spacing leaves room for neighbouring collars (see COLLAR in budgets.ts).
 */
export interface AnchorArc {
  readonly center: number;
  readonly spacing: number;
}

/** Ordinary top arc, used by most shapes. */
export const TOP_ARC: AnchorArc = { center: 0, spacing: 0.55 };

export interface ShapeDefinition {
  readonly profile: "smooth" | "faceted";
  /** Faceted shapes: multiplier for the number of segments around the ring (default 1). */
  readonly facetDensity?: number;
  readonly anchorArc: AnchorArc;
  /**
   * Extra radial offset (mm, usually negative = a dent or chip) of a surface point at ring
   * angle `theta` and axial position `v`. It fades out towards the inner side, so the inner
   * diameter never changes.
   */
  displace?(theta: number, v: number, input: ShapeInput): number;
  /** Axial correction (mm) of the stone seat against the middle of the profile (default 0). */
  seatShiftV?(theta: number, input: ShapeInput): number;
  /** Profile state at angle theta (0 is the top, growing towards +x). Must be 2π-periodic. */
  frame(theta: number, input: ShapeInput): ShapeFrame;
}

export const TWO_PI = Math.PI * 2;

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Signed angle difference wrapped to [-π, π). */
export function wrapPi(angle: number): number {
  return ((((angle + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;
}

/** Bell shape around `center`, periodic in 2π. */
export function angularGauss(theta: number, center: number, sigma: number): number {
  const d = wrapPi(theta - center);
  return Math.exp(-((d / sigma) ** 2));
}

/** Deterministic low-frequency waves in [-1, 1]. */
function meltWave(theta: number): number {
  return 0.5 * Math.sin(2 * theta + 0.7) + 0.3 * Math.sin(3 * theta + 2.1) + 0.2 * Math.sin(5 * theta + 4.0);
}
/** Even counterpart of `meltWave` (mirror-symmetric about the top): the wave an asymmetry of 0 gets. */
function meltWaveEven(theta: number): number {
  return 0.5 * Math.cos(2 * theta) + 0.3 * Math.cos(3 * theta) + 0.2 * Math.cos(5 * theta);
}

/** The melt wave of an asymmetric shape: even at asymmetry 0, the usual lopsided one at 1. */
function meltWaveFor(theta: number, asymmetry: number): number {
  return lerp(meltWaveEven(theta), meltWave(theta), asymmetry);
}

export function meltWaveC(theta: number): number {
  return Math.sin(3 * theta + 0.5);
}

/** Number of items that melt turns on: `first` at melt 0, one more for each equal step up to `last`. */
export function steppedCount(melt: number, first: number, last: number): number {
  const steps = last - first + 1;
  return first + Math.floor(clamp(melt, 0, 0.999999) * steps);
}

export function baseFrame(input: ShapeInput, exponent: number): ShapeFrame {
  return { thickness: input.thicknessMm, width: input.widthMm, exponent, shiftV: 0 };
}

/** Melt modulation of an asymmetric shape: like `withCommonModulation`, but even at asymmetry 0. */
export function withAsymmetricModulation(
  frame: ShapeFrame,
  theta: number,
  input: ShapeInput,
  meltAmplitude: number,
): ShapeFrame {
  frame.thickness *= 1 + meltAmplitude * input.melt * meltWaveFor(theta, input.asymmetry);
  return frame;
}

/** Shared modulation: melt softly varies the thickness along the ring. */
export function withCommonModulation(
  frame: ShapeFrame,
  theta: number,
  input: ShapeInput,
  meltAmplitude: number,
): ShapeFrame {
  frame.thickness *= 1 + meltAmplitude * input.melt * meltWave(theta);
  return frame;
}
