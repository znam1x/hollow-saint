"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useState } from "react";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { UK_RING_INNER_DIAMETER_MM, UK_RING_SIZES, type UkRingSize } from "@/lib/constants";
import { formatPrice, vatPortion } from "@/lib/money";
import type { RingConfig } from "@/lib/schemas/ring-config";
import { AddStatusMessage } from "../cart/AddStatusMessage";
import type { AddStatus } from "../cart/logic";
import { QuantityStepper } from "../cart/QuantityStepper";
import { useCartStore } from "../cart/store";
import { hasWebGl } from "../constructor/hasWebGl";
import { encodeConfig } from "../constructor/link";
import { useConstructorStore } from "../constructor/store";
import { WebGlBoundary } from "../constructor/WebGlBoundary";

// The 3D code is a separate chunk, loaded only here (never in the catalog or the cart).
const RingScene = dynamic(() => import("../constructor/scene/RingScene"), { ssr: false });

const FIELD =
  "w-full border border-hairline bg-bg px-3 py-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2";

type ProductViewProps = {
  slug: string;
  name: string;
  description: string;
  pricePence: number;
  config: RingConfig;
  thumb: string | null;
  /** `?thumb=1`: only a square scene, for the thumbnail script. */
  thumbMode?: boolean;
};

export function ProductView({ slug, name, description, pricePence, config, thumb, thumbMode = false }: ProductViewProps) {
  const t = useTranslations("product");
  const tc = useTranslations("configurator");
  const tCart = useTranslations("cart");
  const locale = useLocale();
  const sizeId = useId();
  const loadConfig = useConstructorStore((state) => state.loadConfig);
  const setUkSize = useConstructorStore((state) => state.setUkSize);
  const addReady = useCartStore((state) => state.addReady);

  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [size, setSize] = useState<UkRingSize>(config.ukSize);
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState<AddStatus | null>(null);

  // The scene reads the constructor store, so the product's config is put there and the visitor's own ring is restored on leaving.
  useEffect(() => {
    const previous = useConstructorStore.getState().config;
    loadConfig(config);
    setLoaded(true);
    return () => loadConfig(previous);
  }, [config, loadConfig]);

  useEffect(() => {
    setWebgl(hasWebGl());
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  const customiseConfig: RingConfig = { ...config, ukSize: size };

  const viewport = (
    <div
      data-testid="product-viewport"
      data-ready={ready ? "true" : "false"}
      role="img"
      aria-label={t("viewportLabel", { name })}
      className={
        thumbMode
          ? "relative h-[800px] w-[800px] bg-bg"
          : "relative aspect-square w-full border border-hairline bg-surface md:aspect-[4/5] lg:aspect-square"
      }
    >
      {!thumbMode && thumb && !ready ? (
        <Image src={thumb} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" priority className="object-contain p-8" />
      ) : null}
      {webgl === null || !loaded ? (
        <div className="absolute inset-0 flex items-center justify-center" role="status">
          {!thumb ? <span className="border border-hairline px-6 py-3 font-mono text-xs uppercase tracking-[0.18em] text-muted">{t("loading")}</span> : null}
        </div>
      ) : webgl ? (
        <div className="absolute inset-0">
          <WebGlBoundary fallback={<p className="p-8 text-sm text-muted">{t("noWebgl")}</p>}>
            <RingScene turntable={false} onReady={onReady} />
          </WebGlBoundary>
        </div>
      ) : (
        <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-muted" role="alert">
          {t("noWebgl")}
        </p>
      )}
    </div>
  );

  if (thumbMode) return viewport;

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      {viewport}
      <div>
        <p className="text-base leading-relaxed text-muted" data-testid="product-description">
          {description}
        </p>

        <div className="mt-8" data-testid="product-price-block">
          <p className="font-serif text-3xl text-text" data-testid="product-price" data-price={pricePence}>
            {formatPrice(pricePence, locale)}
          </p>
          <p className="mt-1 text-xs text-muted" data-testid="product-vat" data-vat={vatPortion(pricePence)}>
            {t("priceVat", { vat: formatPrice(vatPortion(pricePence), locale) })}
          </p>
        </div>

        <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 border-y border-hairline py-5 text-sm">
          <dt className="text-muted">{t("shape")}</dt>
          <dd>{tc(`shapes.${config.shape}`)}</dd>
          <dt className="text-muted">{t("metal")}</dt>
          <dd>{tc(`metals.${config.metal}`)}</dd>
          <dt className="text-muted">{t("finish")}</dt>
          <dd>{tc(`finishes.${config.finish}`)}</dd>
        </dl>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor={sizeId} className="block text-xs font-medium uppercase tracking-[0.16em] text-muted">
              {t("size")}
            </label>
            <select
              id={sizeId}
              value={size}
              data-testid="product-size"
              className={`${FIELD} mt-2`}
              onChange={(event) => {
                const next = event.target.value as UkRingSize;
                setSize(next);
                setUkSize(next);
              }}
            >
              {UK_RING_SIZES.map((option) => (
                <option key={option} value={option}>
                  {t("sizeOption", { size: option, mm: UK_RING_INNER_DIAMETER_MM[option].toFixed(1) })}
                </option>
              ))}
            </select>
          </div>
          <div>
            <p className="block text-xs font-medium uppercase tracking-[0.16em] text-muted">{t("quantity")}</p>
            <div className="mt-2">
              <QuantityStepper
                value={quantity}
                onChange={setQuantity}
                decreaseLabel={t("decrease")}
                increaseLabel={t("increase")}
                groupLabel={t("quantity")}
                testId="product-quantity"
              />
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start gap-4">
          <button
            type="button"
            data-testid="add-to-cart"
            className={buttonStyles("primary")}
            onClick={() => setStatus(addReady(slug, size, quantity, pricePence))}
          >
            {tCart("add")}
          </button>
          <AddStatusMessage status={status} />
          <Link
            href={{ pathname: "/constructor", query: { c: encodeConfig(customiseConfig) } }}
            data-testid="customise"
            className={buttonStyles("ghost", "md")}
          >
            {t("customise")}
          </Link>
        </div>
      </div>
    </div>
  );
}
