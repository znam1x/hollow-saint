"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { buttonStyles, Heading, Text } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { LOCALES, SHIPPING_METHODS, type Locale } from "@/lib/constants";
import { formatPrice } from "@/lib/money";
import { cartTotals } from "../cart/logic";
import { useCartStore } from "../cart/store";
import { placeOrderAction, quoteAction } from "./actions";
import { EMPTY_CARD, isCardValid, type CardFields } from "./card";
import { CardForm } from "./CardForm";
import { clearDraft, readDraft, type CheckoutDraft } from "./draft";
import { toRequestLines } from "./requestLines";
import { orderTotals, type OrderTotals } from "./shipping";
import { TotalsList } from "./TotalsList";

type Problem = "server_error" | "invalid_input" | "quote_failed" | null;

/**
 * Step 3: the demo payment. The card fields are checked in the browser only (format, Luhn, expiry)
 * and kept in memory: they are never sent to the server, stored, or logged. The server request
 * carries the order, not the card.
 */
export function PaymentView() {
  const t = useTranslations("payment");
  const tc = useTranslations("checkout");
  const locale = useLocale();
  const router = useRouter();
  const lines = useCartStore((state) => state.lines);
  const hydrated = useCartStore((state) => state.hydrated);
  const clearCart = useCartStore((state) => state.clear);

  const [draft, setDraft] = useState<CheckoutDraft | null | undefined>(undefined);
  const [quote, setQuote] = useState<OrderTotals | null>(null);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [problem, setProblem] = useState<Problem>(null);
  /** The total the buyer has accepted (equal to the server's quote, or accepted after a change). */
  const [acceptedTotal, setAcceptedTotal] = useState<number | null>(null);
  /** The total the buyer saw in the cart before the server quote came (to detect a change). */
  const [previousTotal, setPreviousTotal] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [card, setCard] = useState<CardFields>(EMPTY_CARD);
  const lock = useRef(false);

  useEffect(() => {
    setDraft(readDraft());
  }, []);

  const requestLines = useMemo(() => toRequestLines(lines), [lines]);
  const linesKey = JSON.stringify(requestLines);
  const shippingMethod = draft?.form.shippingMethod;
  const seenItemsPence = useMemo(() => cartTotals(lines).sumPence, [lines]);

  // Ask the server what the order really costs.
  useEffect(() => {
    if (!hydrated || done || !draft || requestLines.length === 0 || !shippingMethod) return;
    let cancelled = false;
    setProblem(null);
    quoteAction({ lines: requestLines, shippingMethod })
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setUnavailable([]);
          setQuote(result.quote);
          // Same items price as the cart showed: nothing to confirm. Otherwise the buyer must accept the new total.
          const same = result.quote.subtotalPence === seenItemsPence;
          setPreviousTotal(same ? null : orderTotals(seenItemsPence, shippingMethod).totalPence);
          setAcceptedTotal(same ? result.quote.totalPence : null);
        } else if (result.code === "unavailable") {
          setQuote(null);
          setUnavailable(result.slugs);
        } else {
          setProblem("quote_failed");
        }
      })
      .catch(() => {
        if (!cancelled) setProblem("quote_failed");
      });
    return () => {
      cancelled = true;
    };
    // `seenItemsPence` is read once per quote; the lines key and the method decide when to ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, done, draft, linesKey, shippingMethod]);

  if (!hydrated || draft === undefined) {
    return (
      <p role="status" className="text-muted" data-testid="payment-loading">
        {t("loading")}
      </p>
    );
  }

  if (lines.length === 0 && !done) {
    return (
      <div data-testid="payment-empty">
        <p className="font-serif text-2xl">{tc("emptyTitle")}</p>
        <Link href="/catalog" className={`${buttonStyles("primary")} mt-8`}>
          {tc("emptyCta")}
        </Link>
      </div>
    );
  }

  if (draft === null) {
    return (
      <div data-testid="payment-no-draft">
        <p className="font-serif text-2xl">{t("noDraftTitle")}</p>
        <Text variant="muted" className="mt-3 max-w-md">
          {t("noDraftText")}
        </Text>
        <Link href="/checkout" className={`${buttonStyles("primary")} mt-8`}>
          {t("toCheckout")}
        </Link>
      </div>
    );
  }

  const { contact, address } = draft.form;
  const method = SHIPPING_METHODS[draft.form.shippingMethod];
  const canConfirm = quote !== null && acceptedTotal === quote.totalPence && unavailable.length === 0 && !pending && !done && isCardValid(card);
  const changed = quote !== null && acceptedTotal !== quote.totalPence;

  const confirm = async () => {
    if (lock.current || !canConfirm || !quote) return;
    lock.current = true;
    setPending(true);
    setProblem(null);
    const outcome = await placeOrderAction({
      idempotencyKey: draft.idempotencyKey,
      locale: (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : "en",
      lines: requestLines,
      contact,
      address,
      shippingMethod: draft.form.shippingMethod,
      consent: draft.form.consent,
      expectedTotalPence: quote.totalPence,
    }).catch(() => null);

    if (outcome?.ok) {
      // Success: the order exists. Only now the cart and the draft are cleared (the lock stays on).
      setDone(true);
      setCard(EMPTY_CARD);
      clearCart();
      clearDraft();
      router.push(`/order/${outcome.publicId}`);
      return;
    }

    // Any failure: the cart stays as it is and the button works again.
    if (outcome && !outcome.ok && outcome.code === "prices_changed") {
      setPreviousTotal(quote.totalPence);
      setQuote(outcome.quote);
      setAcceptedTotal(null);
    } else if (outcome && !outcome.ok && outcome.code === "unavailable") {
      setUnavailable(outcome.slugs);
    } else if (outcome && !outcome.ok && outcome.code === "invalid_input") {
      setProblem("invalid_input");
    } else {
      setProblem("server_error");
    }
    lock.current = false;
    setPending(false);
  };

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]" data-testid="payment-view">
      <div className="space-y-10">
        <p className="border-l-2 border-accent pl-3 text-sm" data-testid="demo-notice">
          {t("demoNotice")}
        </p>
        <Text variant="muted" className="max-w-xl">
          {t("noCardNote")}
        </Text>

        <CardForm value={card} onChange={setCard} disabled={pending || done} />

        <section aria-labelledby="pay-deliver-title">
          <Heading variant="eyebrow" id="pay-deliver-title">
            {t("deliverTo")}
          </Heading>
          <address className="mt-4 not-italic leading-relaxed" data-testid="payment-address">
            {contact.name}
            <br />
            {address.line1}
            {address.line2 ? (
              <>
                <br />
                {address.line2}
              </>
            ) : null}
            <br />
            {address.city}, {address.postcode}
            <br />
            {tc("countryValue")}
          </address>
          <p className="mt-3 text-sm text-muted">
            {tc(`methods.${draft.form.shippingMethod}`)}, {tc("days", { min: method.minDays, max: method.maxDays })}
          </p>
          <Link href="/checkout" className="mt-3 inline-block text-xs text-muted underline underline-offset-4 hover:text-text">
            {t("edit")}
          </Link>
        </section>
      </div>

      <aside aria-label={tc("summary")} className="h-fit border border-hairline p-6" data-testid="payment-summary">
        <Heading variant="eyebrow">{tc("summary")}</Heading>

        <div aria-live="polite" className="mt-6 space-y-4">
          {quote === null && unavailable.length === 0 && problem !== "quote_failed" ? (
            <p className="text-sm text-muted" data-testid="quote-loading">
              {t("quoting")}
            </p>
          ) : null}

          {unavailable.length > 0 ? (
            <div role="alert" data-testid="payment-unavailable" className="border-l-2 border-accent pl-3 text-sm">
              <p>{t("unavailable")}</p>
              <Link href="/cart" className="mt-2 inline-block underline underline-offset-4">
                {t("toCart")}
              </Link>
            </div>
          ) : null}

          {problem === "quote_failed" ? (
            <p role="alert" className="border-l-2 border-accent pl-3 text-sm" data-testid="payment-error">
              {t("errors.quote_failed")}
            </p>
          ) : null}

          {changed && quote ? (
            <div role="alert" data-testid="prices-changed" className="border-l-2 border-accent pl-3 text-sm">
              <p className="font-medium">{t("changedTitle")}</p>
              <p className="mt-1">
                {previousTotal !== null
                  ? t("changedText", { now: formatPrice(quote.totalPence, locale), old: formatPrice(previousTotal, locale) })
                  : t("changedTextNoOld", { now: formatPrice(quote.totalPence, locale) })}
              </p>
              <button
                type="button"
                data-testid="accept-new-total"
                onClick={() => setAcceptedTotal(quote.totalPence)}
                className={`${buttonStyles("primary", "sm")} mt-3`}
              >
                {t("accept", { amount: formatPrice(quote.totalPence, locale) })}
              </button>
            </div>
          ) : null}
        </div>

        {quote ? (
          <div className="mt-6">
            <TotalsList totals={quote} testIdPrefix="pay" />
          </div>
        ) : null}

        <div aria-live="polite">
          {problem === "server_error" || problem === "invalid_input" ? (
            <p role="alert" className="mt-4 border-l-2 border-accent pl-3 text-sm" data-testid="payment-error">
              {t(`errors.${problem}`)}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          data-testid="confirm-payment"
          onClick={() => void confirm()}
          disabled={!canConfirm}
          aria-disabled={!canConfirm}
          className={`${buttonStyles("primary")} mt-6 w-full`}
        >
          {pending || done ? t("confirming") : t("confirm")}
        </button>
        <p className="mt-3 text-xs text-muted">{t("demoNotice")}</p>
        <Link href="/checkout" className="mt-3 inline-block text-xs text-muted underline underline-offset-4 hover:text-text">
          {t("back")}
        </Link>
      </aside>
    </div>
  );
}
