"use client";

import { useTranslations } from "next-intl";
import { RING_SHAPES, isSymmetric, type RingShape } from "@/lib/constants";
import { useConstructorStore } from "../store";
import { RadioOption } from "./RadioOption";

export function ShapePicker() {
  const t = useTranslations("configurator");
  const shape = useConstructorStore((state) => state.config.shape);
  const setShape = useConstructorStore((state) => state.setShape);

  return (
    <div role="radiogroup" aria-label={t("sections.shape")} className="grid grid-cols-3 gap-2">
      {RING_SHAPES.map((value: RingShape) => (
        <RadioOption
          key={value}
          name="shape"
          value={value}
          variant="tile"
          checked={shape === value}
          onSelect={() => setShape(value)}
          testId={`shape-${value}`}
        >
          <span className="break-words">{t(`shapes.${value}`)}</span>
          <span className="text-[0.6rem] uppercase tracking-[0.1em] text-muted">
            {isSymmetric(value) ? t("symmetric") : t("asymmetric")}
          </span>
        </RadioOption>
      ))}
    </div>
  );
}
