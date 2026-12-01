import { z } from "zod";
import { checkoutFormSchema, type CheckoutForm } from "./schema";

/**
 * The checkout form kept in sessionStorage (this tab only) between step 1 and the payment screen.
 * It holds the contact details, the address and ONE random key for the whole attempt: the same
 * key is sent again on every retry, so the server never creates a second order for it.
 * There is nothing about payment here (the site has no card fields at all).
 */

const DRAFT_KEY = "hollow-saint-checkout";

const draftSchema = z.object({
  form: checkoutFormSchema,
  idempotencyKey: z.uuid(),
});

export type CheckoutDraft = { form: CheckoutForm; idempotencyKey: string };

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Never throws: broken or missing data is simply "no draft". */
export function readDraft(): CheckoutDraft | null {
  try {
    const raw = storage()?.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = draftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The key of the current attempt: kept from the previous draft, or a new random one. */
function currentIdempotencyKey(): string {
  return readDraft()?.idempotencyKey ?? globalThis.crypto.randomUUID();
}

export function writeDraft(form: CheckoutForm): CheckoutDraft {
  const draft: CheckoutDraft = { form, idempotencyKey: currentIdempotencyKey() };
  try {
    storage()?.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Storage blocked: the payment screen will send the user back to step 1.
  }
  return draft;
}

export function clearDraft(): void {
  try {
    storage()?.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}
