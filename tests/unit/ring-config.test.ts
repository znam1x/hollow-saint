import { describe, expect, it } from "vitest";
import { LEGACY_SHAPE_MAP, RING_SHAPES } from "../../src/lib/constants";
import { ringConfigSchema, type RingConfig } from "../../src/lib/schemas/ring-config";

const valid: RingConfig = {
  shape: "band",
  thickness: 0.5,
  width: 0.5,
  twist: 0,
  melt: 0.5,
  bend: 0.25,
  asymmetry: 0.6,
  metal: "silver",
  stones: [],
  finish: "polished",
  ukSize: "M",
};

function failedFields(input: unknown): string[] {
  const result = ringConfigSchema.safeParse(input);
  if (result.success) return [];
  return result.error.issues.map((issue) => String(issue.path[0]));
}

describe("ringConfigSchema", () => {
  it("accepts a valid config without engraving", () => {
    expect(ringConfigSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts all 8 shapes", () => {
    // Stage 4: signet and ribbon were removed, 8 shapes remain.
    expect(RING_SHAPES).toHaveLength(8);
    for (const shape of RING_SHAPES) {
      expect(ringConfigSchema.safeParse({ ...valid, shape }).success).toBe(true);
    }
  });

  it("rejects shapes from the previous design, including asym", () => {
    expect(failedFields({ ...valid, shape: "asym" })).toEqual(["shape"]);
  });

  it("accepts every metal, stone type, cut and finish", () => {
    for (const metal of ["silver", "yellow_gold", "rose_gold", "white_gold", "black_rhodium"]) {
      expect(ringConfigSchema.safeParse({ ...valid, metal }).success).toBe(true);
    }
    for (const stone of ["black", "red", "white", "amethyst", "citrine", "garnet"]) {
      for (const cut of ["round", "cabochon"]) {
        const stones = [{ slot: 0, stone, cut, size: 0.5 }];
        expect(ringConfigSchema.safeParse({ ...valid, stones }).success).toBe(true);
      }
    }
    for (const finish of ["polished", "matte", "patina"]) {
      expect(ringConfigSchema.safeParse({ ...valid, finish }).success).toBe(true);
    }
  });

  it("accepts range boundaries 0 and 1", () => {
    expect(
      ringConfigSchema.safeParse({ ...valid, thickness: 0, width: 1, bend: 1, melt: 1 }).success,
    ).toBe(true);
  });

  it("rejects values just outside the 0-1 range", () => {
    expect(failedFields({ ...valid, bend: 1.01 })).toEqual(["bend"]);
    expect(failedFields({ ...valid, bend: -0.01 })).toEqual(["bend"]);
    expect(failedFields({ ...valid, melt: -0.01 })).toEqual(["melt"]);
  });

  it("accepts engraving of exactly 15 characters and rejects 16", () => {
    expect(ringConfigSchema.safeParse({ ...valid, engraving: "a".repeat(15) }).success).toBe(true);
    expect(failedFields({ ...valid, engraving: "a".repeat(16) })).toEqual(["engraving"]);
  });

  it("accepts UK sizes H and Z and rejects A and Z1", () => {
    expect(ringConfigSchema.safeParse({ ...valid, ukSize: "H" }).success).toBe(true);
    expect(ringConfigSchema.safeParse({ ...valid, ukSize: "Z" }).success).toBe(true);
    expect(failedFields({ ...valid, ukSize: "A" })).toEqual(["ukSize"]);
    expect(failedFields({ ...valid, ukSize: "Z1" })).toEqual(["ukSize"]);
  });

  it("reports one error per invalid field", () => {
    const fields = failedFields({ ...valid, engraving: "a".repeat(16), bend: 1.5, ukSize: "A" });
    expect(fields.sort()).toEqual(["bend", "engraving", "ukSize"]);
  });

  it("rejects unknown enum values, NaN and missing fields", () => {
    expect(failedFields({ ...valid, metal: "gold" })).toEqual(["metal"]);
    expect(failedFields({ ...valid, width: Number.NaN })).toEqual(["width"]);
    expect(failedFields({ ...valid, shape: undefined })).toEqual(["shape"]);
  });

  describe("migration of old configs (stage 3.3)", () => {
    const LEGACY_SHAPES = ["twin", "stack", "braid", "melt", "twist", "gap", "pool", "bubble", "branch", "crystal", "lace", "signet", "ribbon"] as const;

    // Stage 4: signet and ribbon were removed too, so the map now has 13 keys and targets the eight remaining shapes.
    it("turns every removed shape into one of the eight", () => {
      expect(Object.keys(LEGACY_SHAPE_MAP).sort()).toEqual([...LEGACY_SHAPES].sort());
      for (const shape of LEGACY_SHAPES) {
        const result = ringConfigSchema.safeParse({ ...valid, shape });
        expect(result.success, shape).toBe(true);
        if (result.success) expect(RING_SHAPES, shape).toContain(result.data.shape);
      }
    });

    it("maps the shapes as the stage 3.3 task says", () => {
      const expected = {
        twin: "band", stack: "band", braid: "band",
        melt: "cluster", pool: "cluster", bubble: "cluster", branch: "cluster",
        twist: "offset", gap: "offset",
        crystal: "facet",
        lace: "cluster",
      } as const;
      for (const [from, to] of Object.entries(expected)) {
        const result = ringConfigSchema.safeParse({ ...valid, shape: from });
        expect(result.success && result.data.shape, from).toBe(to);
      }
    });

    it("keeps the other fields of the old config", () => {
      const result = ringConfigSchema.safeParse({ ...valid, shape: "twin", thickness: 0.3, width: 0.8 });
      expect(result.success && result.data.thickness).toBe(0.3);
      expect(result.success && result.data.width).toBe(0.8);
    });

    it("sets twist to 0 whatever it was", () => {
      for (const twist of [0, 0.4, 1]) {
        const result = ringConfigSchema.safeParse({ ...valid, shape: "twist", twist });
        expect(result.success && result.data.twist, `twist=${twist}`).toBe(0);
      }
    });

    it("reads a config without bend as bend 0", () => {
      const { bend: _unused, ...withoutBend } = valid;
      const result = ringConfigSchema.safeParse(withoutBend);
      expect(result.success && result.data.bend).toBe(0);
    });

    it("still rejects a shape that never existed", () => {
      expect(failedFields({ ...valid, shape: "asym" })).toEqual(["shape"]);
      expect(failedFields({ ...valid, shape: "constructor" })).toEqual(["shape"]);
    });

    it("reads the whole stage 3.2 stored string", () => {
      const old =
        '{"shape":"bubble","thickness":0.5,"width":0.6,"twist":0.9,"melt":0.1,"metal":"rose_gold","stones":[{"slot":0,"stone":"red","cut":"round","size":0.5}],"finish":"polished","ukSize":"N"}';
      const result = ringConfigSchema.safeParse(JSON.parse(old));
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.shape).toBe("cluster");
        expect(result.data.twist).toBe(0);
        expect(result.data.bend).toBe(0);
        expect(result.data.stones).toHaveLength(1);
      }
    });
  });

  describe("stones", () => {
    const stone = (slot: number) => ({ slot, stone: "red", cut: "round", size: 0.5 });

    it("accepts 0 to 6 stones and rejects 7", () => {
      for (let count = 0; count <= 6; count++) {
        const stones = Array.from({ length: count }, (_, slot) => stone(slot));
        expect(ringConfigSchema.safeParse({ ...valid, stones }).success, `${count} stones`).toBe(true);
      }
      const seven = Array.from({ length: 7 }, (_, slot) => stone(slot));
      expect(failedFields({ ...valid, stones: seven })).toContain("stones");
    });

    it("rejects the type none inside the array", () => {
      expect(failedFields({ ...valid, stones: [{ ...stone(0), stone: "none" }] })).toEqual(["stones"]);
    });

    it("rejects bad slots, sizes and two stones in one slot", () => {
      expect(failedFields({ ...valid, stones: [stone(6)] })).toEqual(["stones"]);
      expect(failedFields({ ...valid, stones: [stone(-1)] })).toEqual(["stones"]);
      expect(failedFields({ ...valid, stones: [{ ...stone(0), size: 1.1 }] })).toEqual(["stones"]);
      expect(failedFields({ ...valid, stones: [stone(2), stone(2)] })).toEqual(["stones"]);
    });

    it("migrates the old `stone` field: red becomes one round stone in slot 0", () => {
      const { stones: _unused, ...withoutStones } = valid;
      const result = ringConfigSchema.safeParse({ ...withoutStones, stone: "red", cut: "cabochon" });
      expect(result.success).toBe(true);
      if (!result.success) return;
      expect(result.data.stones).toEqual([{ slot: 0, stone: "red", cut: "round", size: 0.5 }]);
      expect("stone" in result.data).toBe(false);
    });

    it("migrates the old stone none to an empty array", () => {
      const { stones: _unused, ...withoutStones } = valid;
      const result = ringConfigSchema.safeParse({ ...withoutStones, stone: "none" });
      expect(result.success && result.data.stones).toEqual([]);
    });

    it("reports an unknown old stone instead of dropping it", () => {
      const { stones: _unused, ...withoutStones } = valid;
      expect(failedFields({ ...withoutStones, stone: "ruby" })).toEqual(["stones"]);
    });

    it("reads an old stored config string (stage 1-3 format)", () => {
      const old =
        '{"shape":"offset","thickness":0.5,"width":0.6,"twist":0,"melt":0.1,"metal":"rose_gold","stone":"red","cut":"cabochon","finish":"polished","ukSize":"N"}';
      const result = ringConfigSchema.safeParse(JSON.parse(old));
      expect(result.success).toBe(true);
      expect(result.success && result.data.stones).toHaveLength(1);
    });
  });
});
