import {
  CURRENCY_SYMBOL,
  DEFAULT_LOCALE,
  LOCALES,
  PRICE_NUMBER_LOCALE,
  VAT_PERCENT,
  type Locale,
} from "./constants";

function assertPence(pence: number): void {
  if (!Number.isSafeInteger(pence) || pence < 0) {
    throw new RangeError(`Price must be a non-negative integer number of pence, got ${pence}`);
  }
}

function resolveLocale(locale: string): Locale {
  return (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : DEFAULT_LOCALE;
}

/** 12900 -> "£129.00". Same visual format for every supported locale. */
export function formatPrice(pence: number, locale: string): string {
  assertPence(pence);
  const pounds = Math.floor(pence / 100);
  const rest = pence % 100;
  const grouped = pounds.toLocaleString(PRICE_NUMBER_LOCALE[resolveLocale(locale)]);
  return `${CURRENCY_SYMBOL}${grouped}.${String(rest).padStart(2, "0")}`;
}

/** Part of a VAT-inclusive price that is VAT, rounded to whole pence. 12000 -> 2000. */
export function vatPortion(pence: number): number {
  assertPence(pence);
  return Math.round((pence * VAT_PERCENT) / (100 + VAT_PERCENT));
}
