"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Heading } from "@/components/ui";
import { Input } from "@/components/ui/Input";
import { formatCardNumber, formatCvc, formatExpiry, validateCard, type CardFields } from "./card";

type Props = {
  value: CardFields;
  onChange: (next: CardFields) => void;
  disabled?: boolean;
};

/** Demo card fields. Errors appear when a field is left, and update as you type. */
export function CardForm({ value, onChange, disabled }: Props) {
  const t = useTranslations("payment.card");
  const [touched, setTouched] = useState<Partial<Record<keyof CardFields, boolean>>>({});
  const errors = validateCard(value);

  const touch = (name: keyof CardFields) => setTouched((prev) => ({ ...prev, [name]: true }));
  const errorFor = (name: keyof CardFields) => {
    const code = errors[name];
    return touched[name] && code ? t(`errors.${code}`) : undefined;
  };

  return (
    <section aria-labelledby="pay-card-title" data-testid="card-form">
      <Heading variant="eyebrow" id="pay-card-title">
        {t("title")}
      </Heading>
      <div className="mt-4 grid max-w-xl gap-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Input
            label={t("number")}
            name="cc-number"
            data-testid="card-number"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="1234 5678 9012 3456"
            value={value.number}
            disabled={disabled}
            hint={t("numberHint")}
            error={errorFor("number")}
            onChange={(e) => onChange({ ...value, number: formatCardNumber(e.target.value) })}
            onBlur={() => touch("number")}
          />
        </div>
        <div className="sm:col-span-2">
          <Input
            label={t("holder")}
            name="cc-name"
            data-testid="card-holder"
            autoComplete="cc-name"
            value={value.holder}
            disabled={disabled}
            error={errorFor("holder")}
            onChange={(e) => onChange({ ...value, holder: e.target.value.slice(0, 60) })}
            onBlur={() => touch("holder")}
          />
        </div>
        <Input
          label={t("expiry")}
          name="cc-exp"
          data-testid="card-expiry"
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder={t("expiryPlaceholder")}
          value={value.expiry}
          disabled={disabled}
          error={errorFor("expiry")}
          onChange={(e) => onChange({ ...value, expiry: formatExpiry(e.target.value) })}
          onBlur={() => touch("expiry")}
        />
        <Input
          label={t("cvc")}
          name="cc-csc"
          data-testid="card-cvc"
          inputMode="numeric"
          autoComplete="cc-csc"
          placeholder="123"
          value={value.cvc}
          disabled={disabled}
          error={errorFor("cvc")}
          onChange={(e) => onChange({ ...value, cvc: formatCvc(e.target.value) })}
          onBlur={() => touch("cvc")}
        />
      </div>
    </section>
  );
}
