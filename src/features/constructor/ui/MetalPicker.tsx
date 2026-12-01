"use client";

import { useTranslations } from "next-intl";
import { RING_METALS } from "@/lib/constants";
import { METAL_MATERIALS } from "../materials";
import { useConstructorStore } from "../store";
import { RadioOption } from "./RadioOption";

export function MetalPicker() {
  const t = useTranslations("configurator");
  const metal = useConstructorStore((state) => state.config.metal);
  const setMetal = useConstructorStore((state) => state.setMetal);

  return (
    <div role="radiogroup" aria-label={t("sections.metal")} className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-1 xl:grid-cols-2">
      {RING_METALS.map((value) => (
        <RadioOption
          key={value}
          name="metal"
          value={value}
          checked={metal === value}
          onSelect={() => setMetal(value)}
          testId={`metal-${value}`}
        >
          <span
            aria-hidden="true"
            className="size-5 shrink-0 rounded-full border border-hairline"
            style={{ backgroundColor: METAL_MATERIALS[value].color }}
          />
          <span>{t(`metals.${value}`)}</span>
        </RadioOption>
      ))}
    </div>
  );
}
