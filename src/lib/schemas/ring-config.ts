import { z } from "zod";
import {
  ENGRAVING_MAX_LENGTH,
  ENGRAVING_PATTERN,
  LEGACY_SHAPE_MAP,
  STONE_SIZE_MAX,
  STONE_SIZE_MIN,
  MAX_STONES,
  RING_CUTS,
  RING_FINISHES,
  RING_METALS,
  RING_PARAM_MAX,
  RING_PARAM_MIN,
  RING_SHAPES,
  RING_STONE_TYPES,
  UK_RING_SIZES,
} from "../constants.ts";

const unitRange = z.number().min(RING_PARAM_MIN).max(RING_PARAM_MAX);

const stoneSchema = z.object({
  slot: z.number().int().min(0).max(MAX_STONES - 1),
  stone: z.enum(RING_STONE_TYPES),
  cut: z.enum(RING_CUTS),
  /** 0.3..1 maps to a 3..6 mm stone (see STONE_SIZE_MM). */
  size: z.number().min(STONE_SIZE_MIN).max(STONE_SIZE_MAX),
});

const ringConfigObject = z.object({
  shape: z.enum(RING_SHAPES),
  thickness: unitRange,
  width: unitRange,
  /** Twist of the molten shape, 0..1 (other shapes ignore it). */
  twist: unitRange.default(0),
  melt: unitRange,
  /** Wave bend of the ring, 0..1. Old configs have none: they read as 0. */
  bend: unitRange.default(0),
  /** How different the two sides of an asymmetric shape are, 0..1. Old configs read as 0.6. */
  asymmetry: unitRange.default(0.6),
  metal: z.enum(RING_METALS),
  stones: z
    .array(stoneSchema)
    .max(MAX_STONES)
    .refine((stones) => new Set(stones.map((item) => item.slot)).size === stones.length, {
      message: "Two stones cannot share a slot",
    })
    .default([]),
  finish: z.enum(RING_FINISHES),
  engraving: z
    .string()
    .max(ENGRAVING_MAX_LENGTH)
    .regex(ENGRAVING_PATTERN, "Engraving allows letters, digits, space, hyphen and apostrophe")
    .optional(),
  ukSize: z.enum(UK_RING_SIZES),
});

function isLegacyShape(shape: unknown): shape is keyof typeof LEGACY_SHAPE_MAP {
  return typeof shape === "string" && Object.hasOwn(LEGACY_SHAPE_MAP, shape);
}

/**
 * Old configs are brought up to date here, so old Product.config and OrderItem.configSnapshot
 * rows still read:
 * - stages 1-3: one `stone` string became the `stones` array (an unknown stone name is kept,
 *   so validation reports it);
 * - stages 3.3 and 3.4: removed shapes (including lace) turn into one of the ten (see
 *   LEGACY_SHAPE_MAP) and their `twist` becomes 0; a missing `bend` becomes 0, a missing
 *   `twist` 0 and a missing `asymmetry` 0.6 (schema defaults).
 */
function migrateLegacyConfig(input: unknown): unknown {
  if (typeof input !== "object" || input === null) return input;
  let config: Record<string, unknown> = { ...input };

  if ("stone" in config) {
    const { stone, ...rest } = config;
    config = rest;
    if (!("stones" in config)) {
      config.stones = stone === "none" ? [] : [{ slot: 0, stone, cut: "round", size: 0.5 }];
    }
  }

  // Stage 4: the stone size starts at 0.3 (3 mm); smaller old sizes are raised to it.
  if (Array.isArray(config.stones)) {
    config.stones = config.stones.map((item: unknown) => {
      if (typeof item !== "object" || item === null) return item;
      const record = item as Record<string, unknown>;
      return typeof record.size === "number" && record.size < STONE_SIZE_MIN
        ? { ...record, size: STONE_SIZE_MIN }
        : item;
    });
  }

  if (isLegacyShape(config.shape)) {
    config.shape = LEGACY_SHAPE_MAP[config.shape];
    // A removed shape (signet and ribbon included) never twisted the new shape: twist stays 0.
    config.twist = 0;
  }
  return config;
}

export const ringConfigSchema = z.preprocess(migrateLegacyConfig, ringConfigObject);

export type RingConfig = z.output<typeof ringConfigObject>;
export type RingStone = z.output<typeof stoneSchema>;
