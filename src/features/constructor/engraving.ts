// Engraving text rules shared by the form, the schema checks and the 3D relief. Pure.

import { ENGRAVING_MAX_LENGTH, ENGRAVING_PATTERN } from "@/lib/constants";

type EngravingProblem = "too_long" | "bad_characters";

interface EngravingCheck {
  ok: boolean;
  problem?: EngravingProblem;
  /** The characters that are not allowed (each once), for the error message. */
  badCharacters: string[];
  length: number;
}

/** Checks the text the way the schema does: up to 15 characters, letters, digits, space, - and '. */
export function checkEngraving(text: string): EngravingCheck {
  const length = text.length;
  const bad = [...new Set([...text].filter((char) => !ENGRAVING_PATTERN.test(char)))];
  if (bad.length > 0) return { ok: false, problem: "bad_characters", badCharacters: bad, length };
  if (length > ENGRAVING_MAX_LENGTH) return { ok: false, problem: "too_long", badCharacters: [], length };
  return { ok: true, badCharacters: [], length };
}

/** The text stored in the config: edges trimmed; an empty text means no engraving. */
export function engravingForConfig(text: string): string | undefined {
  const trimmed = text.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
