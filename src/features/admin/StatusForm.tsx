"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { changeStatusAction, type ChangeStatusState } from "./actions";

const INITIAL: ChangeStatusState = { result: "idle" };

type StatusOption = { value: string; label: string };

/** The select only OFFERS the allowed transitions; the server checks the rule again whatever it receives. */
export function StatusForm({ publicId, options }: { publicId: string; options: StatusOption[] }) {
  const t = useTranslations("admin.detail");
  const [state, formAction, pending] = useActionState(changeStatusAction, INITIAL);

  const messages: Record<ChangeStatusState["result"], string | null> = {
    idle: null,
    ok: t("ok"),
    forbidden: t("forbidden"),
    invalid_input: t("invalidInput"),
    not_found: t("notFound"),
    invalid_transition: t("invalidTransition"),
    conflict: t("conflict"),
  };
  const message = messages[state.result];

  if (options.length === 0) {
    return <p className="text-sm text-muted">{t("none")}</p>;
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="publicId" value={publicId} />
      <div className="flex flex-col gap-1">
        <label htmlFor="admin-new-status" className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
          {t("newStatus")}
        </label>
        <select
          id="admin-new-status"
          name="to"
          required
          className="border-0 border-b border-hairline bg-transparent py-3 text-base text-text focus-visible:border-silver"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value} className="bg-bg">
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" disabled={pending} className={buttonStyles("primary")} data-testid="admin-status-submit">
        {t("submit")}
      </button>
      <p role="status" aria-live="polite" data-testid="admin-status-message" className="min-h-6 text-sm text-text">
        {message}
      </p>
    </form>
  );
}
