import { describe, expect, it } from "vitest";
import enMessages from "../../src/i18n/messages/en.json";
import ruMessages from "../../src/i18n/messages/ru.json";
import { buildRingGeometry } from "../../src/features/constructor/geometry/ring";
import { LEGACY_SHAPE_MAP, RING_SHAPES } from "../../src/lib/constants";
import { ringConfigSchema } from "../../src/lib/schemas/ring-config";
import { makeConfig } from "./geometry/helpers";

const baseJson = {
  thickness: 0.5,
  width: 0.5,
  melt: 0.2,
  metal: "silver",
  stones: [],
  finish: "polished",
  ukSize: "M",
};

describe("stage 4: removed shapes", () => {
  it("has exactly the 8 shapes of the brief", () => {
    expect([...RING_SHAPES]).toEqual(["band", "facet", "hammer", "barrel", "offset", "cluster", "crown", "molten"]);
  });

  it("migrates signet to band and ribbon to offset (twist becomes 0)", () => {
    const signet = ringConfigSchema.parse({ ...baseJson, shape: "signet", twist: 0.8 });
    expect(signet.shape).toBe("band");
    expect(signet.twist).toBe(0);
    const ribbon = ringConfigSchema.parse({ ...baseJson, shape: "ribbon", twist: 1 });
    expect(ribbon.shape).toBe("offset");
    expect(ribbon.twist).toBe(0);
  });

  it("keeps signet and ribbon in the migration map only", () => {
    expect(LEGACY_SHAPE_MAP.signet).toBe("band");
    expect(LEGACY_SHAPE_MAP.ribbon).toBe("offset");
    for (const target of Object.values(LEGACY_SHAPE_MAP)) expect(RING_SHAPES).toContain(target);
  });

  it("does not accept unknown shapes", () => {
    expect(ringConfigSchema.safeParse({ ...baseJson, shape: "nonsense" }).success).toBe(false);
  });

  it("has no removed keys in the dictionaries and both have the same shape keys", () => {
    const en = Object.keys(enMessages.configurator.shapes).sort();
    const ru = Object.keys(ruMessages.configurator.shapes).sort();
    expect(en).toEqual([...RING_SHAPES].sort());
    expect(ru).toEqual(en);
  });
});

describe("stage 4: molten twist", () => {
  const positions = (twist: number) => buildRingGeometry(makeConfig({ shape: "molten", twist, melt: 0.5 }), "low").positions;

  it("changes the geometry, and twist 0 differs from twist 1", () => {
    const a = positions(0);
    const b = positions(1);
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff = Math.max(diff, Math.abs((a[i] as number) - (b[i] as number)));
    expect(diff).toBeGreaterThan(0.3);
  });

  it("other shapes ignore twist", () => {
    const a = buildRingGeometry(makeConfig({ shape: "hammer", twist: 0 }), "low").positions;
    const b = buildRingGeometry(makeConfig({ shape: "hammer", twist: 1 }), "low").positions;
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});
