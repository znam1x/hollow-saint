/**
 * Demo card entry: pure helpers. The values live only in the browser's memory while the payment
 * step is open. They are never sent to the server, never stored, never put in the draft.
 */

export type CardFields = {
  holder: string;
  number: string;
  expiry: string;
  cvc: string;
};

export type CardErrorCode = "holder" | "number" | "expiry" | "expired" | "cvc";
export type CardErrors = Partial<Record<keyof CardFields, CardErrorCode>>;

export const EMPTY_CARD: CardFields = { holder: "", number: "", expiry: "", cvc: "" };

/** Digits only, at most 19 (the longest card number), grouped by four. */
export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 19);
  return digits.replace(/(.{4})/g, "$1 ").trim();
}

/** "1230" -> "12/30". A lone first digit above 1 gets a leading zero ("4" -> "04/"). */
export function formatExpiry(raw: string): string {
  let digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function formatCvc(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 4);
}

/** The Luhn checksum: catches a mistyped digit. */
export function luhnValid(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

export function validateCard(card: CardFields, now: Date = new Date()): CardErrors {
  const errors: CardErrors = {};

  if (!/^[\p{L}][\p{L} .'-]{1,59}$/u.test(card.holder.trim())) errors.holder = "holder";

  const digits = card.number.replace(/\s/g, "");
  if (digits.length < 13 || digits.length > 19 || !luhnValid(digits)) errors.number = "number";

  const match = /^(\d{2})\/(\d{2})$/.exec(card.expiry);
  if (!match) {
    errors.expiry = "expiry";
  } else {
    const month = Number(match[1]);
    const year = 2000 + Number(match[2]);
    if (month < 1 || month > 12) {
      errors.expiry = "expiry";
    } else if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
      // A card is valid through the last day of its month.
      errors.expiry = "expired";
    }
  }

  if (!/^\d{3,4}$/.test(card.cvc)) errors.cvc = "cvc";

  return errors;
}

export function isCardValid(card: CardFields, now?: Date): boolean {
  return Object.keys(validateCard(card, now)).length === 0;
}
