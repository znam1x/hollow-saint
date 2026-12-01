"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { RING_PARAM_MAX, RING_PARAM_MIN } from "@/lib/constants";
import { useConstructorStore, type RingParam } from "../store";

interface SliderFieldProps {
  param: RingParam;
}

/**
 * The slider keeps its own draft value so the thumb moves smoothly. The store is updated at
 * most once per animation frame, and "dragging" switches the 3D geometry to low quality.
 */
export function SliderField({ param }: SliderFieldProps) {
  const t = useTranslations("configurator");
  const id = useId();
  const stored = useConstructorStore((state) => state.config[param]);
  const setParam = useConstructorStore((state) => state.setParam);
  const setDragging = useConstructorStore((state) => state.setDragging);
  const [draft, setDraft] = useState<number | null>(null);
  const frame = useRef(0);
  const latest = useRef(stored);

  const value = draft ?? stored;
  const percent = Math.round(value * 100);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const commit = (next: number) => {
    latest.current = next;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      setParam(param, latest.current);
    });
  };

  const finish = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    setParam(param, latest.current);
    setDraft(null);
    setDragging(false);
  };

  return (
    <div className="py-3">
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id} className="text-text">
          {t(`form.${param}`)}
        </label>
        <output htmlFor={id} className="font-mono tabular-nums text-muted">
          {percent}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="ring-slider mt-3 w-full"
        min={RING_PARAM_MIN}
        max={RING_PARAM_MAX}
        step={0.01}
        value={value}
        aria-valuetext={t("valueText", { value: percent })}
        data-testid={`slider-${param}`}
        onPointerDown={() => setDragging(true)}
        onPointerUp={finish}
        onPointerCancel={finish}
        onBlur={() => draft !== null && finish()}
        onChange={(event) => {
          const next = Number(event.target.value);
          setDraft(next);
          commit(next);
        }}
        onKeyUp={() => {
          // Keyboard changes are single steps: store them at once, in high quality.
          if (draft !== null) finish();
        }}
      />
    </div>
  );
}
