"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { isWeakMobile } from "./device";
import { hasWebGl } from "./hasWebGl";
import { useConstructorStore } from "./store";
import { WebGlBoundary } from "./WebGlBoundary";

const IS_DEV = process.env.NODE_ENV === "development";
// The dev overlay is a separate, lazy chunk behind a build-time constant: production drops it.
const DevStatsOverlay = IS_DEV ? dynamic(() => import("./DevStatsOverlay"), { ssr: false }) : null;

function LoadingFrame({ label }: { label: string }) {
  return (
    <div className="flex h-full items-center justify-center" role="status">
      <span className="border border-hairline px-6 py-3 font-mono text-xs uppercase tracking-[0.18em] text-muted">
        {label}
      </span>
    </div>
  );
}

// The 3D code (three, r3f, drei) is a separate chunk that is loaded only in the browser.
const RingScene = dynamic(() => import("./scene/RingScene"), { ssr: false });

export function ConstructorViewport() {
  const t = useTranslations("configurator");
  const shape = useConstructorStore((state) => state.config.shape);
  const metal = useConstructorStore((state) => state.config.metal);
  const bend = useConstructorStore((state) => state.config.bend);
  const asymmetry = useConstructorStore((state) => state.config.asymmetry);
  const stoneCount = useConstructorStore((state) => state.config.stones.length);
  const setStoreWebgl = useConstructorStore((state) => state.setWebgl);
  const [turntable, setTurntable] = useState(false);
  // Weak phones get no turntable button and no spin (checked in the browser).
  const [weakMobile, setWeakMobile] = useState(false);
  // null until the browser has been checked (the server cannot know).
  const [webgl, setWebgl] = useState<boolean | null>(null);

  useEffect(() => {
    const ok = hasWebGl();
    setWebgl(ok);
    setStoreWebgl(ok);
    setWeakMobile(isWeakMobile());
  }, [setStoreWebgl]);

  const description = t("description", {
    shape: t(`shapes.${shape}`).toLowerCase(),
    metal: t(`metals.${metal}`).toLowerCase(),
    stones: stoneCount === 0 ? "" : t("stonesSuffix", { count: stoneCount }),
  });

  const fallback = (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center" role="alert">
      <p className="font-serif text-2xl">{t("fallback.title")}</p>
      <p className="max-w-sm text-sm text-muted">{t("fallback.text")}</p>
      <Link href="/catalog" className={buttonStyles("ghost", "md")}>
        {t("fallback.cta")}
      </Link>
    </div>
  );

  return (
    <div
      data-testid="viewport"
      data-shape={shape}
      data-metal={metal}
      data-stone-count={stoneCount}
      data-bend={bend}
      data-asymmetry={asymmetry}
      className="relative h-[60svh] min-h-72 border border-hairline md:h-[70svh] md:min-h-96 lg:h-full"
    >
      <div role="img" aria-label={t("viewportLabel")} className="absolute inset-0">
        {webgl === null ? (
          <LoadingFrame label={t("loading")} />
        ) : webgl ? (
          <WebGlBoundary fallback={fallback}>
            <RingScene turntable={turntable && !weakMobile} />
          </WebGlBoundary>
        ) : (
          fallback
        )}
      </div>
      <p className="sr-only" aria-live="polite" data-testid="description">
        {description}
      </p>
      {webgl && !weakMobile ? (
        <button
          type="button"
          aria-pressed={turntable}
          onClick={() => setTurntable((value) => !value)}
          data-testid="turntable"
          className="absolute right-3 top-3 border border-hairline bg-bg px-3 py-2 text-xs uppercase tracking-[0.14em] text-muted transition-colors hover:border-accent hover:text-text aria-pressed:border-accent aria-pressed:text-text"
        >
          {t("turntable")}
        </button>
      ) : null}
      {DevStatsOverlay && webgl ? <DevStatsOverlay /> : null}
    </div>
  );
}
