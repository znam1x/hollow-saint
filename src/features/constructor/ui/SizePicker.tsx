"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { UK_RING_INNER_DIAMETER_MM, UK_RING_SIZES, type UkRingSize } from "@/lib/constants";
import { useConstructorStore } from "../store";

const FIELD =
  "w-full border border-hairline bg-bg px-3 py-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2";

/** Drop-down with the UK sizes H to Z and the inner diameter of each. */
export function SizePicker() {
  const t = useTranslations("configurator");
  const id = useId();
  const ukSize = useConstructorStore((state) => state.config.ukSize);
  const setUkSize = useConstructorStore((state) => state.setUkSize);

  return (
    <div>
      <label htmlFor={id} className="block text-sm text-text">
        {t("ukSize.label")}
      </label>
      <select
        id={id}
        value={ukSize}
        data-testid="uk-size"
        aria-describedby={`${id}-hint`}
        className={`${FIELD} mt-2`}
        onChange={(event) => setUkSize(event.target.value as UkRingSize)}
      >
        {UK_RING_SIZES.map((size) => (
          <option key={size} value={size}>
            {t("ukSize.option", { size, mm: UK_RING_INNER_DIAMETER_MM[size].toFixed(1) })}
          </option>
        ))}
      </select>
      <p id={`${id}-hint`} className="mt-2 text-xs text-muted">
        {t("ukSize.hint", { mm: UK_RING_INNER_DIAMETER_MM[ukSize].toFixed(1) })}
      </p>
    </div>
  );
}
