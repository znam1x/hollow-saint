import type { RingShape } from "@/lib/constants";
import { cluster, offset } from "./asymmetric";
import { barrel } from "./barrel";
import type { ShapeDefinition } from "./common";
import { crown } from "./crown";
import { hammer } from "./hammer";
import { molten } from "./molten";
import { band, facet } from "./symmetric";

export const SHAPE_DEFINITIONS: Record<RingShape, ShapeDefinition> = {
  band,
  facet,
  hammer,
  barrel,
  offset,
  cluster,
  crown,
  molten,
};
