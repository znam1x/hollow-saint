"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { ENGRAVING_MAX_LENGTH } from "@/lib/constants";
import { checkEngraving } from "../engraving";
import { useConstructorStore } from "../store";

const FIELD =
  "w-full border border-hairline bg-bg px-3 py-3 text-sm text-text focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * Text field for the engraving. The text is kept in the field as typed; it goes to the config
 * only while it is valid (up to 15 characters, allowed characters), so the ring never shows a
 * half-valid text. The counter and the error are tied to the field with aria-describedby.
 */
export function EngravingField() {
  const t = useTranslations("configurator");
  const id = useId();
  const stored = useConstructorStore((state) => state.config.engraving ?? "");
  const setEngraving = useConstructorStore((state) => state.setEngraving);
  const [text, setText] = useState(stored);
  const committed = useRef(stored);

  // The config changed from outside (a shared link, reset): show it.
  useEffect(() => {
    if (stored !== committed.current) {
      committed.current = stored;
      setText(stored);
    }
  }, [stored]);

  const check = checkEngraving(text);
  const counterId = `${id}-counter`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  const onChange = (value: string) => {
    setText(value);
    if (checkEngraving(value).ok) {
      committed.current = value.trim();
      setEngraving(value);
    }
  };

  const error =
    check.problem === "too_long"
      ? t("engraving.tooLong", { max: ENGRAVING_MAX_LENGTH })
      : check.problem === "bad_characters"
        ? t("engraving.badChars", { chars: check.badCharacters.join(" ") })
        : null;

  return (
    <div>
      <label htmlFor={id} className="block text-sm text-text">
        {t("engraving.label")}
      </label>
      <input
        id={id}
        type="text"
        value={text}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        data-testid="engraving-input"
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, counterId, error ? errorId : null].filter(Boolean).join(" ")}
        onChange={(event) => onChange(event.target.value)}
        className={`${FIELD} mt-2`}
      />
      <p id={hintId} className="mt-2 text-xs text-muted">
        {t("engraving.hint")}
      </p>
      <p
        id={counterId}
        data-testid="engraving-counter"
        className={`mt-1 font-mono text-xs tabular-nums ${check.length > ENGRAVING_MAX_LENGTH ? "text-text" : "text-muted"}`}
      >
        {t("engraving.counter", { count: check.length, max: ENGRAVING_MAX_LENGTH })}
      </p>
      {error ? (
        <p id={errorId} role="alert" data-testid="engraving-error" className="mt-2 border-l-2 border-accent pl-3 text-sm text-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
