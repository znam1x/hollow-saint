import { describe, expect, it } from "vitest";
import { checkEngraving, engravingForConfig } from "../../src/features/constructor/engraving";
import { ENGRAVING } from "../../src/features/constructor/geometry/budgets";
import { engravingPixels, glyphFor, toEngravingChars } from "../../src/features/constructor/geometry/engravingFont";
import { buildEngravingMesh } from "../../src/features/constructor/geometry/engravingMesh";
import { buildRingGeometry } from "../../src/features/constructor/geometry/ring";
import { UK_RING_INNER_DIAMETER_MM } from "../../src/lib/constants";
import { ringConfigSchema } from "../../src/lib/schemas/ring-config";
import { BASE_CONFIG, makeConfig } from "./geometry/helpers";

const parse = (engraving: unknown) => ringConfigSchema.safeParse({ ...BASE_CONFIG, engraving });

describe("engraving: validation", () => {
  it("accepts Latin, Cyrillic, digits, space, hyphen and apostrophe up to 15 characters", () => {
    for (const text of ["ANNA", "Анна", "Anna-Maria 07", "O'Neil", "Д’Артаньян", "", "123456789012345", "ёЁйЙ ЩЪЫ", "Zoë"]) {
      expect(parse(text).success, text).toBe(true);
      expect(checkEngraving(text).ok, text).toBe(true);
    }
  });

  it("rejects 16 characters", () => {
    expect(parse("1234567890123456").success).toBe(false);
    expect(checkEngraving("1234567890123456")).toMatchObject({ ok: false, problem: "too_long", length: 16 });
  });

  it("rejects emoji and other symbols and names the bad characters", () => {
    for (const text of ["love 😀", "a_b", "a/b", "a.b", "a@b", "a!b", "①", "漢字", "العربية"]) {
      expect(parse(text).success, text).toBe(false);
      expect(checkEngraving(text).problem, text).toBe("bad_characters");
    }
    expect(checkEngraving("a😀b😀").badCharacters).toEqual(["😀"]);
  });

  it("keeps an engraving in the config only when it has visible characters", () => {
    expect(engravingForConfig("  ANNA  ")).toBe("ANNA");
    expect(engravingForConfig("   ")).toBeUndefined();
    expect(engravingForConfig("")).toBeUndefined();
  });
});

describe("engraving: font", () => {
  it("has a glyph for every allowed letter, digit and mark", () => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'’АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯІЇЄҐ";
    for (const char of alphabet) {
      const glyph = glyphFor(char);
      expect(glyph, char).not.toBeNull();
      expect(glyph?.length, char).toBe(7);
      for (const row of glyph ?? []) expect(row.length, char).toBe(5);
    }
  });

  it("uppercases and strips diacritics from Latin letters but keeps Й", () => {
    expect(toEngravingChars("zoë")).toEqual(["Z", "O", "E"]);
    expect(toEngravingChars("йё")).toEqual(["Й", "Ё"]);
  });

  it("returns pixels inside the 7 rows and the columns", () => {
    const { pixels, columns } = engravingPixels("AB C");
    // A, gap, B, gap, space (3), gap, C
    expect(columns).toBe(5 + 1 + 5 + 1 + 3 + 1 + 5);
    for (const [x, y] of pixels) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(columns);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(7);
    }
  });
});

describe("engraving: relief on the inner side", () => {
  const surface = (config = makeConfig({ shape: "band", width: 0.6 })) => buildRingGeometry(config, "high").surface;

  it("builds nothing for an empty text", () => {
    expect(buildEngravingMesh(surface(), "").mesh).toBeNull();
  });

  it("sits on the inner face, thin, and not on the outer side", () => {
    const result = buildEngravingMesh(surface(), "ANNA");
    expect(result.mesh).not.toBeNull();
    const { positions } = result.mesh ?? { positions: new Float32Array() };
    const inner = UK_RING_INNER_DIAMETER_MM.M / 2;
    for (let i = 0; i < positions.length; i += 3) {
      const r = Math.hypot(positions[i] as number, positions[i + 1] as number);
      expect(r).toBeLessThanOrEqual(inner + ENGRAVING.sinkMm + 0.02);
      expect(r).toBeGreaterThanOrEqual(inner - ENGRAVING.reliefMm - 0.02);
    }
  });

  it("is centred at the bottom of the ring (y < 0, x around 0)", () => {
    const { positions } = buildEngravingMesh(surface(), "ANNA").mesh ?? { positions: new Float32Array() };
    let sumX = 0;
    let n = 0;
    for (let i = 0; i < positions.length; i += 3) {
      expect(positions[i + 1] as number).toBeLessThan(0);
      sumX += positions[i] as number;
      n++;
    }
    expect(Math.abs(sumX / n)).toBeLessThan(0.6);
  });

  it("works with Cyrillic text for every UK size", () => {
    for (const ukSize of ["H", "M", "Z"] as const) {
      const result = buildEngravingMesh(surface(makeConfig({ shape: "band", width: 0.6, ukSize })), "Анна-Мария");
      expect(result.mesh, ukSize).not.toBeNull();
      expect(result.mesh?.positions.every(Number.isFinite), ukSize).toBe(true);
    }
  });

  it("gives up gracefully when the inner face is too narrow", () => {
    const result = buildEngravingMesh(surface(makeConfig({ shape: "band", width: 0 })), "ANNA");
    if (result.mesh === null) expect(result.reason).toBe("too_narrow");
    else expect(result.pixelMm).toBeGreaterThanOrEqual(ENGRAVING.minPixelMm);
  });

  it("changes nothing in the ring mesh itself", () => {
    const a = buildRingGeometry(makeConfig({ shape: "band", engraving: "ANNA" }), "low").positions;
    const b = buildRingGeometry(makeConfig({ shape: "band" }), "low").positions;
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});
