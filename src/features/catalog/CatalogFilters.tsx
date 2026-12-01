import { getTranslations } from "next-intl/server";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { RING_METALS } from "@/lib/constants";
import { CATALOG_PRICE_LIMIT_GBP, CATALOG_SORTS, CATALOG_TYPES, type CatalogQuery } from "./filters";

const FIELD =
  "w-full border border-hairline bg-bg px-3 py-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2";
const LABEL = "block text-xs font-medium uppercase tracking-[0.16em] text-muted";

/**
 * A plain GET form: it works without JavaScript, every field has a label, and the page
 * reads the result through `parseCatalogQuery`.
 */
export async function CatalogFilters({ query, locale }: { query: CatalogQuery; locale: string }) {
  const t = await getTranslations({ locale, namespace: "catalog.filters" });
  const tc = await getTranslations({ locale, namespace: "configurator" });

  return (
    <form method="get" role="search" aria-label={t("label")} data-testid="catalog-filters" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
      <div className="lg:col-span-1">
        <label htmlFor="f-type" className={LABEL}>
          {t("type")}
        </label>
        <select id="f-type" name="type" defaultValue={query.type} className={`${FIELD} mt-2`}>
          {CATALOG_TYPES.map((value) => (
            <option key={value} value={value}>
              {t(value === "all" ? "typeAll" : value === "symmetric" ? "typeSymmetric" : "typeAsymmetric")}
            </option>
          ))}
        </select>
      </div>
      <div className="lg:col-span-1">
        <label htmlFor="f-metal" className={LABEL}>
          {t("metal")}
        </label>
        <select id="f-metal" name="metal" defaultValue={query.metal} className={`${FIELD} mt-2`}>
          <option value="all">{t("metalAll")}</option>
          {RING_METALS.map((metal) => (
            <option key={metal} value={metal}>
              {tc(`metals.${metal}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="lg:col-span-1">
        <label htmlFor="f-min" className={LABEL}>
          {t("minPrice")}
        </label>
        <input id="f-min" name="min" type="number" inputMode="numeric" min={0} max={CATALOG_PRICE_LIMIT_GBP} step={1} defaultValue={query.min ?? ""} className={`${FIELD} mt-2`} />
      </div>
      <div className="lg:col-span-1">
        <label htmlFor="f-max" className={LABEL}>
          {t("maxPrice")}
        </label>
        <input id="f-max" name="max" type="number" inputMode="numeric" min={0} max={CATALOG_PRICE_LIMIT_GBP} step={1} defaultValue={query.max ?? ""} className={`${FIELD} mt-2`} />
      </div>
      <div className="lg:col-span-1">
        <label htmlFor="f-sort" className={LABEL}>
          {t("sort")}
        </label>
        <select id="f-sort" name="sort" defaultValue={query.sort} className={`${FIELD} mt-2`}>
          {CATALOG_SORTS.map((value) => (
            <option key={value} value={value}>
              {t(value === "price_asc" ? "sortAsc" : "sortDesc")}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-5 lg:col-span-1 lg:flex-col lg:items-start lg:gap-3 min-[1360px]:h-[46px] min-[1360px]:flex-row min-[1360px]:items-center min-[1360px]:gap-5">
        <button type="submit" className={`${buttonStyles("primary", "sm")} h-full`} data-testid="filters-apply">
          {t("apply")}
        </button>
        <Link href="/catalog" className="text-xs uppercase tracking-[0.16em] text-muted underline underline-offset-4 hover:text-text">
          {t("reset")}
        </Link>
      </div>
    </form>
  );
}
