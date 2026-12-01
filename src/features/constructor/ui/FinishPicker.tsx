"use client";

import { useTranslations } from "next-intl";
import { RING_FINISHES } from "@/lib/constants";
import { useConstructorStore } from "../store";
import { RadioOption } from "./RadioOption";

/** Radio group "Finish": polished, matte or patina. */
export function FinishPicker() {
  const t = useTranslations("configurator");
  const finish = useConstructorStore((state) => state.config.finish);
  const setFinish = useConstructorStore((state) => state.setFinish);

  return (
    <div role="radiogroup" aria-label={t("sections.finish")}>
      {RING_FINISHES.map((value) => (
        <RadioOption
          key={value}
          name="finish"
          value={value}
          checked={finish === value}
          onSelect={() => setFinish(value)}
          testId={`finish-${value}`}
        >
          <span className="flex flex-col">
            <span>{t(`finishes.${value}`)}</span>
            <span className="text-xs text-muted">{t(`finishNotes.${value}`)}</span>
          </span>
        </RadioOption>
      ))}
    </div>
  );
}
