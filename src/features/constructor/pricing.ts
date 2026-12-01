// Price of a configured ring. Pure: no three.js, no React. All amounts are integer pence in GBP
// and already include VAT (20%). Prices are for display only; the price of an order is recalculated
// on the server (src/features/checkout/pricing.ts).

import { PRICE_MAX_PENCE, PRICE_MIN_PENCE, isSymmetric, type RingStoneType } from "@/lib/constants";
import { vatPortion } from "@/lib/money";
import type { RingConfig } from "@/lib/schemas/ring-config";

/** Every price constant lives here, in pence. */
export const PRICING = {
  basePence: 12000,
  asymmetricShapePence: 4000,
  metalPence: {
    silver: 0,
    yellow_gold: 18000,
    rose_gold: 18000,
    white_gold: 20000,
    black_rhodium: 12000,
  },
  stonePence: {
    black: 6000,
    white: 6000,
    red: 6000,
    amethyst: 5000,
    citrine: 5000,
    garnet: 6000,
  } satisfies Record<RingStoneType, number>,
  cabochonPence: 1000,
  /** The stone cost is multiplied by `sizeFactorBase + sizeFactorSlope * size`. */
  sizeFactorBase: 0.6,
  sizeFactorSlope: 0.8,
  finishPence: { polished: 0, matte: 2000, patina: 3000 },
  engravingPence: 2500,
} as const;

type PriceLineKind = "base" | "shape" | "metal" | "stone" | "finish" | "engraving";

interface PriceLine {
  kind: PriceLineKind;
  /** Stones only: the seat. */
  slot?: number;
  pence: number;
}

interface PriceBreakdown {
  /** The price to pay: the sum of the lines, clamped to the allowed range. */
  totalPence: number;
  /** The VAT inside the total (VAT is included in every price). */
  vatPence: number;
  /** The sum of the lines before the clamp. */
  rawPence: number;
  /** True when the clamp changed the sum. */
  clamped: boolean;
  lines: PriceLine[];
}

/** True when the engraving has at least one visible character. */
function hasEngraving(engraving: string | undefined): boolean {
  return typeof engraving === "string" && engraving.trim().length > 0;
}

function stonePricePence(stone: RingConfig["stones"][number]): number {
  const kind = PRICING.stonePence[stone.stone] + (stone.cut === "cabochon" ? PRICING.cabochonPence : 0);
  return Math.round(kind * (PRICING.sizeFactorBase + PRICING.sizeFactorSlope * stone.size));
}

export function calculatePriceBreakdown(config: RingConfig): PriceBreakdown {
  const lines: PriceLine[] = [
    { kind: "base", pence: PRICING.basePence },
    { kind: "shape", pence: isSymmetric(config.shape) ? 0 : PRICING.asymmetricShapePence },
    { kind: "metal", pence: PRICING.metalPence[config.metal] },
    ...[...config.stones]
      .sort((a, b) => a.slot - b.slot)
      .map((stone): PriceLine => ({ kind: "stone", slot: stone.slot, pence: stonePricePence(stone) })),
    { kind: "finish", pence: PRICING.finishPence[config.finish] },
    { kind: "engraving", pence: hasEngraving(config.engraving) ? PRICING.engravingPence : 0 },
  ];
  const rawPence = lines.reduce((sum, line) => sum + line.pence, 0);
  const totalPence = Math.min(PRICE_MAX_PENCE, Math.max(PRICE_MIN_PENCE, rawPence));
  return { totalPence, vatPence: vatPortion(totalPence), rawPence, clamped: totalPence !== rawPence, lines };
}

/** Total price in pence, VAT included, between £120 and £890. */
export function calculatePrice(config: RingConfig): number {
  return calculatePriceBreakdown(config).totalPence;
}
