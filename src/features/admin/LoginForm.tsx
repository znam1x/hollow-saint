"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Input, buttonStyles } from "@/components/ui";
import { loginAction, type LoginState } from "./actions";

const INITIAL: LoginState = { error: null };

export function LoginForm() {
  const t = useTranslations("admin.login");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(loginAction, INITIAL);

  const message =
    state.error === "wrong_password"
      ? t("wrongPassword")
      : state.error === "too_many"
        ? t("tooMany")
        : state.error === "invalid"
          ? t("invalid")
          : state.error === "forbidden"
            ? t("forbidden")
            : undefined;

  return (
    <form action={formAction} className="flex max-w-sm flex-col gap-6" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <Input
        label={t("password")}
        name="password"
        type="password"
        autoComplete="current-password"
        required
        maxLength={200}
        error={message}
      />
      <div aria-live="polite" role="status" className="sr-only">
        {message}
      </div>
      <button type="submit" disabled={pending} className={buttonStyles("primary")} data-testid="admin-login-submit">
        {t("submit")}
      </button>
    </form>
  );
}
