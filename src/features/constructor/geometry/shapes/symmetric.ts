import {
  baseFrame,
  TOP_ARC,
  withCommonModulation,
  type ShapeDefinition,
} from "./common";

/** Even ribbon with comfortable rounding. */
export const band: ShapeDefinition = {
  profile: "smooth",
  anchorArc: TOP_ARC,
  frame(theta, input) {
    return withCommonModulation(baseFrame(input, 3.2), theta, input, 0.18);
  },
};

/** Flat faces and sharp edges. The melt amplitude is small so the faces survive. */
export const facet: ShapeDefinition = {
  profile: "faceted",
  anchorArc: TOP_ARC,
  frame(theta, input) {
    return withCommonModulation(baseFrame(input, 4), theta, input, 0.08);
  },
};
