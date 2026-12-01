"use client";

import { CART_LIMITS } from "./schema";

type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
  groupLabel: string;
  testId?: string;
};

const BUTTON =
  "inline-flex h-10 w-10 items-center justify-center border border-hairline text-text transition-colors " +
  "hover:border-accent hover:bg-accent disabled:hover:border-hairline disabled:hover:bg-transparent disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";

/** − 1 + with limits 1..5. The plus button is disabled at the maximum. */
export function QuantityStepper({ value, onChange, decreaseLabel, increaseLabel, groupLabel, testId }: QuantityStepperProps) {
  return (
    <div role="group" aria-label={groupLabel} className="inline-flex items-center gap-3">
      <button type="button" aria-label={decreaseLabel} className={BUTTON} disabled={value <= 1} onClick={() => onChange(value - 1)} data-testid={testId ? `${testId}-decrease` : undefined}>
        <span aria-hidden="true">−</span>
      </button>
      <output className="min-w-6 text-center font-mono text-sm tabular-nums" data-testid={testId} aria-live="polite">
        {value}
      </output>
      <button type="button" aria-label={increaseLabel} className={BUTTON} disabled={value >= CART_LIMITS.maxQuantity} onClick={() => onChange(value + 1)} data-testid={testId ? `${testId}-increase` : undefined}>
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
