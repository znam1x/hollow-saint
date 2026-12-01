import type { RingConfig } from "@/lib/schemas/ring-config";
import { buildRingGeometry } from "./ring";
import type { GeometryQuality, RingAnchor } from "./types";

/**
 * Stone seats of a ring, indexed by slot: up to 6 points with a position and an outward
 * normal. Every shape has six.
 */
export function getAnchors(config: RingConfig, quality: GeometryQuality = "high"): RingAnchor[] {
  return buildRingGeometry(config, quality).anchors;
}
