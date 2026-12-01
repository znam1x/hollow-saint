import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/money";
import type { ProductView } from "./products";

type ProductCardProps = { product: ProductView; locale: string; priority?: boolean };

/** One ready-made ring. No WebGL here: a flat thumbnail, or a framed placeholder until it exists. */
export async function ProductCard({ product, locale, priority = false }: ProductCardProps) {
  const t = await getTranslations({ locale, namespace: "catalog" });

  return (
    <li data-testid="product-card" data-slug={product.slug} data-shape={product.config.shape} data-metal={product.config.metal}>
      <Link
        href={`/product/${product.slug}`}
        className="group block focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        <div className="relative aspect-square border border-hairline bg-bg transition-colors duration-200 group-hover:border-accent-hover motion-reduce:transition-none">
          {product.thumb ? (
            <Image
              src={product.thumb}
              alt=""
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              priority={priority}
              loading={priority ? undefined : "lazy"}
              className="object-contain p-6 transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
            />
          ) : (
            <div className="absolute inset-4 flex items-center justify-center border border-hairline" data-testid="thumb-placeholder">
              <span className="font-mono text-xs uppercase tracking-[0.18em] text-muted">{t("thumbMissing")}</span>
            </div>
          )}
        </div>
        <div className="mt-4 flex items-baseline justify-between gap-4">
          <h2 className="font-serif text-xl leading-tight text-text">{product.name}</h2>
          <p className="shrink-0 text-right font-mono text-sm tabular-nums text-text" data-testid="card-price" data-price={product.pricePence}>
            {formatPrice(product.pricePence, locale)}
          </p>
        </div>
        <p className="mt-1 text-xs text-muted">{t("price", { price: formatPrice(product.pricePence, locale) })}</p>
      </Link>
    </li>
  );
}
