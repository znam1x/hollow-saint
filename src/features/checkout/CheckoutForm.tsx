"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { buttonStyles, Heading, Input, Text } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import {
  FREE_STANDARD_SHIPPING_FROM_PENCE,
  SHIPPING_COUNTRY,
  SHIPPING_METHOD_IDS,
  SHIPPING_METHODS,
  type ShippingMethodId,
} from "@/lib/constants";
import { formatPrice } from "@/lib/money";
import { cartTotals } from "../cart/logic";
import { useCartStore } from "../cart/store";
import { readDraft, writeDraft } from "./draft";
import { checkoutFormSchema, fieldErrorsOf } from "./schema";
import { orderTotals, shippingPence } from "./shipping";
import { TotalsList } from "./TotalsList";

type Values = {
  name: string;
  email: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  shippingMethod: ShippingMethodId;
  consent: boolean;
};

const EMPTY: Values = { name: "", email: "", line1: "", line2: "", city: "", postcode: "", shippingMethod: "standard", consent: false };

/** Error key (as the schema reports it) -> the id of the field to focus, in page order. */
const FIELD_IDS: ReadonlyArray<readonly [string, string]> = [
  ["contact.name", "co-name"],
  ["contact.email", "co-email"],
  ["address.line1", "co-line1"],
  ["address.line2", "co-line2"],
  ["address.city", "co-city"],
  ["address.postcode", "co-postcode"],
  ["shippingMethod", "co-shipping-standard"],
  ["consent", "co-consent"],
];

function toInput(values: Values): unknown {
  return {
    contact: { name: values.name, email: values.email },
    address: { line1: values.line1, line2: values.line2, city: values.city, postcode: values.postcode },
    shippingMethod: values.shippingMethod,
    consent: values.consent,
  };
}

/** Steps 1 and 2: contact, address, delivery, consent. Saves a draft and goes to the payment screen. */
export function CheckoutForm() {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const router = useRouter();
  const lines = useCartStore((state) => state.lines);
  const hydrated = useCartStore((state) => state.hydrated);

  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  // Take back what the buyer typed before (this tab only).
  useEffect(() => {
    const draft = readDraft();
    if (!draft) return;
    const { contact, address, shippingMethod, consent } = draft.form;
    setValues({ name: contact.name, email: contact.email, line1: address.line1, line2: address.line2, city: address.city, postcode: address.postcode, shippingMethod, consent });
  }, []);

  const itemsPence = useMemo(() => cartTotals(lines).sumPence, [lines]);
  const totals = orderTotals(itemsPence, values.shippingMethod);

  if (!hydrated) {
    return (
      <p role="status" className="min-h-[9.5rem] text-muted" data-testid="checkout-loading">
        {t("loading")}
      </p>
    );
  }

  if (lines.length === 0) {
    return (
      <div data-testid="checkout-empty">
        <p className="font-serif text-2xl">{t("emptyTitle")}</p>
        <Text variant="muted" className="mt-3 max-w-md">
          {t("emptyText")}
        </Text>
        <Link href="/catalog" className={`${buttonStyles("primary")} mt-8`}>
          {t("emptyCta")}
        </Link>
      </div>
    );
  }

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    if (submitted) {
      const parsed = checkoutFormSchema.safeParse(toInput(next));
      setErrors(parsed.success ? {} : fieldErrorsOf(parsed.error));
    }
  };

  const error = (key: string): string | undefined => {
    const code = errors[key];
    return code ? t(`errors.${code}`) : undefined;
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const parsed = checkoutFormSchema.safeParse(toInput(values));
    if (!parsed.success) {
      const found = fieldErrorsOf(parsed.error);
      setErrors(found);
      const first = FIELD_IDS.find(([key]) => key in found);
      if (first) document.getElementById(first[1])?.focus();
      return;
    }
    setErrors({});
    writeDraft(parsed.data);
    router.push("/checkout/payment");
  };

  const errorCount = Object.keys(errors).length;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]" data-testid="checkout-form">
      <div className="space-y-12">
        <div aria-live="assertive" data-testid="form-error-summary" className="empty:hidden">
          {errorCount > 0 ? (
            <p className="border-l-2 border-accent pl-3 text-sm">{t("errorSummary", { count: errorCount })}</p>
          ) : null}
        </div>

        <fieldset className="space-y-6">
          <legend className="mb-6">
            <Heading variant="eyebrow" number="01">
              {t("sectionContact")}
            </Heading>
          </legend>
          <Input id="co-name" label={t("name")} autoComplete="name" value={values.name} onChange={(e) => set("name", e.target.value)} error={error("contact.name")} maxLength={120} required />
          <Input id="co-email" label={t("email")} type="email" autoComplete="email" inputMode="email" value={values.email} onChange={(e) => set("email", e.target.value)} error={error("contact.email")} maxLength={300} required />
          <Input id="co-line1" label={t("line1")} autoComplete="address-line1" value={values.line1} onChange={(e) => set("line1", e.target.value)} error={error("address.line1")} maxLength={160} required />
          <Input id="co-line2" label={t("line2")} hint={t("optional")} autoComplete="address-line2" value={values.line2} onChange={(e) => set("line2", e.target.value)} error={error("address.line2")} maxLength={160} />
          <div className="grid gap-6 sm:grid-cols-2">
            <Input id="co-city" label={t("city")} autoComplete="address-level2" value={values.city} onChange={(e) => set("city", e.target.value)} error={error("address.city")} maxLength={100} required />
            <Input id="co-postcode" label={t("postcode")} hint={t("postcodeHint")} autoComplete="postal-code" value={values.postcode} onChange={(e) => set("postcode", e.target.value)} error={error("address.postcode")} maxLength={12} required />
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">{t("country")}</p>
            <p className="py-3 text-base" data-testid="country">{SHIPPING_COUNTRY}</p>
            <p className="text-sm text-muted">{t("countryNote")}</p>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-6">
            <Heading variant="eyebrow" number="02">
              {t("sectionDelivery")}
            </Heading>
          </legend>
          {SHIPPING_METHOD_IDS.map((method) => {
            const price = shippingPence(method, itemsPence);
            const method_ = SHIPPING_METHODS[method];
            const selected = values.shippingMethod === method;
            return (
              <label
                key={method}
                htmlFor={`co-shipping-${method}`}
                className={`flex cursor-pointer items-start gap-4 border p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${selected ? "border-silver" : "border-hairline"}`}
              >
                <input
                  id={`co-shipping-${method}`}
                  type="radio"
                  name="shippingMethod"
                  value={method}
                  checked={selected}
                  onChange={() => set("shippingMethod", method)}
                  className="mt-1 accent-[var(--color-silver,#c8c8c8)]"
                />
                <span className="flex-1">
                  <span className="block font-serif text-lg">{t(`methods.${method}`)}</span>
                  <span className="block text-sm text-muted">{t("days", { min: method_.minDays, max: method_.maxDays })}</span>
                </span>
                <span className="font-mono text-sm tabular-nums" data-testid={`price-${method}`} data-price={price}>
                  {price === 0 ? t("free") : formatPrice(price, locale)}
                </span>
              </label>
            );
          })}
          <p className="text-sm text-muted">{t("freeNote", { amount: formatPrice(FREE_STANDARD_SHIPPING_FROM_PENCE, locale) })}</p>
          {errors["shippingMethod"] ? <p className="text-sm">{error("shippingMethod")}</p> : null}
        </fieldset>

        <div>
          <label htmlFor="co-consent" className="flex cursor-pointer items-start gap-3 text-sm">
            <input
              id="co-consent"
              type="checkbox"
              checked={values.consent}
              onChange={(e) => set("consent", e.target.checked)}
              aria-invalid={errors["consent"] ? true : undefined}
              aria-describedby={errors["consent"] ? "co-consent-error" : undefined}
              className="mt-1"
            />
            <span>
              {t.rich("consent", {
                returns: (chunks) => (
                  <Link href="/returns" target="_blank" className="underline underline-offset-4">
                    {chunks}
                  </Link>
                ),
                privacy: (chunks) => (
                  <Link href="/privacy" target="_blank" className="underline underline-offset-4">
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </label>
          {errors["consent"] ? (
            <p id="co-consent-error" className="mt-2 text-sm">
              {error("consent")}
            </p>
          ) : null}
        </div>
      </div>

      <aside aria-label={t("summary")} className="h-fit border border-hairline p-6 lg:sticky lg:top-24" data-testid="checkout-summary">
        <Heading variant="eyebrow">{t("summary")}</Heading>
        <div className="mt-6">
          <TotalsList totals={totals} testIdPrefix="form" />
        </div>
        <p className="mt-4 text-xs text-muted">{t("pricesConfirmed")}</p>
        <button type="submit" data-testid="continue-to-payment" className={`${buttonStyles("primary")} mt-6 w-full`}>
          {t("continue")}
        </button>
        <Link href="/cart" className="mt-3 inline-block text-xs text-muted underline underline-offset-4 hover:text-text">
          {t("backToCart")}
        </Link>
      </aside>
    </form>
  );
}
