"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Heading } from "@/components/ui";
import { buttonStyles } from "@/components/ui/Button";
import { MAX_STONES, isSymmetric } from "@/lib/constants";
import { isNarrowViewport } from "../device";
import { LinkSync } from "../LinkSync";
import { useConstructorStore } from "../store";
import { EngravingField } from "./EngravingField";
import { FinishPicker } from "./FinishPicker";
import { MetalPicker } from "./MetalPicker";
import { AddCustomToCart } from "../../cart/AddCustomToCart";
import { PriceBlock } from "./PriceBlock";
import { ShapePicker } from "./ShapePicker";
import { ShareActions } from "./ShareActions";
import { SizePicker } from "./SizePicker";
import { SliderField } from "./SliderField";
import { StoneEditor } from "./StoneEditor";

/** True below 768 px. Decided in the browser, so the server markup is the open (desktop) one. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setNarrow(isNarrowViewport());
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return narrow;
}

interface SectionProps {
  id: string;
  number: string;
  title: string;
  narrow: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Wide screens: always open. Phones: an accordion, the header is a button. */
function Section({ id, number, title, narrow, open, onToggle, children }: SectionProps) {
  const t = useTranslations("configurator");
  const bodyId = useId();
  const expanded = !narrow || open;
  return (
    <section className="border-b border-hairline py-6" data-testid={`section-${id}`}>
      {narrow ? (
        <h2 className="mb-0">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={bodyId}
            aria-label={t("togglePanel", { section: title })}
            data-testid={`section-${id}-toggle`}
            onClick={onToggle}
            className="flex w-full items-center justify-between gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <span className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
              {number} <span className="text-text">{title}</span>
            </span>
            <span aria-hidden="true" className="font-mono text-muted">
              {expanded ? "−" : "+"}
            </span>
          </button>
        </h2>
      ) : (
        <Heading variant="eyebrow" number={number} as="h2" className="mb-4">
          {title}
        </Heading>
      )}
      <div id={bodyId} hidden={!expanded} data-testid={`section-${id}-body`} className={narrow ? "mt-4" : undefined}>
        {children}
      </div>
    </section>
  );
}

type SectionId = "shape" | "form" | "metal" | "finish" | "stone" | "engraving" | "size";

export function ConstructorPanel() {
  const t = useTranslations("configurator");
  const reset = useConstructorStore((state) => state.reset);
  const shape = useConstructorStore((state) => state.config.shape);
  const linkInvalid = useConstructorStore((state) => state.linkInvalid);
  const narrow = useNarrow();
  // Phones: only the first section (Shape) is open at first.
  const [openId, setOpenId] = useState<Record<SectionId, boolean>>({
    shape: true,
    form: false,
    metal: false,
    finish: false,
    stone: false,
    engraving: false,
    size: false,
  });

  const section = (id: SectionId, number: string, title: string, children: ReactNode) => (
    <Section
      id={id}
      number={number}
      title={title}
      narrow={narrow}
      open={openId[id]}
      onToggle={() => setOpenId((state) => ({ ...state, [id]: !state[id] }))}
    >
      {children}
    </Section>
  );

  return (
    <div aria-label={t("panelLabel")} role="group" className="px-5 pb-8 md:px-8" data-testid="panel">
      <LinkSync />
      <div className="sticky top-0 z-10 -mx-5 border-b border-hairline bg-bg px-5 py-4 md:-mx-8 md:px-8">
        <PriceBlock />
        <AddCustomToCart />
      </div>
      {linkInvalid ? (
        <p role="alert" data-testid="link-invalid" className="mt-4 border-l-2 border-accent pl-3 text-sm text-text">
          {t("linkInvalid")}
        </p>
      ) : null}
      {section("shape", "01", t("sections.shape"), <ShapePicker />)}
      {section(
        "form",
        "02",
        t("sections.form"),
        <>
          <SliderField param="thickness" />
          <SliderField param="width" />
          <SliderField param="melt" />
          <SliderField param="bend" />
          {!isSymmetric(shape) && <SliderField param="asymmetry" />}
          {shape === "molten" && <SliderField param="twist" />}
        </>,
      )}
      {section("metal", "03", t("sections.metal"), <MetalPicker />)}
      {section("finish", "04", t("sections.finish"), <FinishPicker />)}
      {section("stone", "05", t("sections.stone"), <StoneEditor seatCount={MAX_STONES} />)}
      {section("engraving", "06", t("sections.engraving"), <EngravingField />)}
      {section("size", "07", t("sections.size"), <SizePicker />)}
      <div className="mt-6 flex flex-col gap-4">
        <ShareActions />
        <div>
          <button type="button" onClick={reset} className={buttonStyles("ghost", "md")} data-testid="reset">
            {t("reset")}
          </button>
        </div>
      </div>
    </div>
  );
}
