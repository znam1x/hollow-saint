"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { MAX_STONES, RING_CUTS, RING_STONE_TYPES, STONE_SIZE_MAX, STONE_SIZE_MIN, type RingStoneType } from "@/lib/constants";
import type { RingStone } from "@/lib/schemas/ring-config";
import { buttonStyles } from "@/components/ui";
import { stoneDiameterMm } from "../geometry/stoneLayout";
import { STONE_MATERIALS } from "../materials";
import { useConstructorStore } from "../store";

const FIELD =
  "w-full border border-hairline bg-bg px-2 py-2 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2";

function StoneRow({ item, seated }: { item: RingStone; seated: boolean }) {
  const t = useTranslations("configurator");
  const id = useId();
  const setStoneProps = useConstructorStore((state) => state.setStoneProps);
  const removeStone = useConstructorStore((state) => state.removeStone);
  const diameter = stoneDiameterMm(item.size);
  const slotLabel = t("slotLabel", { n: item.slot + 1 });

  return (
    <li className="border-b border-hairline py-4" data-testid={`stone-slot-${item.slot}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm text-text">
          <span
            aria-hidden="true"
            className="size-4 shrink-0 rotate-45 border border-hairline"
            style={{ backgroundColor: STONE_MATERIALS[item.stone].color }}
          />
          {slotLabel}
        </span>
        <button
          type="button"
          onClick={() => removeStone(item.slot)}
          data-testid={`stone-remove-${item.slot}`}
          aria-label={`${t("removeStone")}: ${slotLabel}`}
          className="text-xs uppercase tracking-[0.14em] text-muted underline underline-offset-4 hover:text-text"
        >
          {t("removeStone")}
        </button>
      </div>
      {seated ? null : <p className="mt-2 text-xs text-muted">{t("noSeat")}</p>}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="text-xs text-muted">
          {t("stoneType")}
          <select
            className={`${FIELD} mt-1`}
            value={item.stone}
            data-testid={`stone-type-${item.slot}`}
            onChange={(event) => setStoneProps(item.slot, { stone: event.target.value as RingStoneType })}
          >
            {RING_STONE_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`stones.${type}`)}
              </option>
            ))}
          </select>
        </label>
        <div role="radiogroup" aria-label={`${t("cut")}: ${slotLabel}`} className="text-xs text-muted">
          <span aria-hidden="true">{t("cut")}</span>
          <div className="mt-1 grid grid-cols-2 gap-px border border-hairline">
            {RING_CUTS.map((cut) => (
              <button
                key={cut}
                type="button"
                role="radio"
                aria-checked={item.cut === cut}
                data-testid={`stone-cut-${item.slot}-${cut}`}
                onClick={() => setStoneProps(item.slot, { cut })}
                className={`px-2 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  item.cut === cut ? "bg-text text-bg" : "bg-bg text-text hover:bg-accent"
                }`}
              >
                {t(`cuts.${cut}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3">
        <div className="flex items-baseline justify-between text-xs text-muted">
          <label htmlFor={id}>{t("stoneSize")}</label>
          <output htmlFor={id} className="font-mono tabular-nums">
            {t("sizeValue", { mm: diameter.toFixed(1) })}
          </output>
        </div>
        <input
          id={id}
          type="range"
          className="ring-slider mt-2 w-full"
          min={STONE_SIZE_MIN}
          max={STONE_SIZE_MAX}
          step={0.01}
          value={item.size}
          aria-valuetext={t("sizeValue", { mm: diameter.toFixed(1) })}
          data-testid={`stone-size-${item.slot}`}
          onChange={(event) => setStoneProps(item.slot, { size: Number(event.target.value) })}
        />
      </div>
    </li>
  );
}

/** Up to six seats: occupied ones can be edited or removed, free ones are shown as empty. */
export function StoneEditor({ seatCount }: { seatCount: number }) {
  const t = useTranslations("configurator");
  const stones = useConstructorStore((state) => state.config.stones);
  const addStone = useConstructorStore((state) => state.addStone);
  const full = stones.length >= MAX_STONES;

  return (
    <div data-testid="stone-editor">
      <ul aria-label={t("sections.stone")}>
        {Array.from({ length: MAX_STONES }, (_, slot) => {
          const item = stones.find((candidate) => candidate.slot === slot);
          return item ? (
            <StoneRow key={slot} item={item} seated={slot < seatCount} />
          ) : (
            <li
              key={slot}
              data-testid={`stone-empty-${slot}`}
              className="border-b border-hairline py-3 text-sm text-muted"
            >
              {t("emptySlot")} · {slot + 1}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={full}
        onClick={() => addStone("white", "round")}
        data-testid="add-stone"
        className={`${buttonStyles("ghost", "md")} mt-4 disabled:opacity-40`}
      >
        {t("addStone")}
      </button>
    </div>
  );
}
