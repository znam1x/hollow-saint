import { describe, expect, it } from "vitest";
import {
  ASYMMETRIC_SHAPES,
  RING_SHAPES,
  SYMMETRIC_SHAPES,
  isSymmetric,
} from "../../src/lib/constants";

describe("isSymmetric", () => {
  it("is true for symmetric shapes", () => {
    for (const shape of SYMMETRIC_SHAPES) expect(isSymmetric(shape)).toBe(true);
    expect(isSymmetric("band")).toBe(true);
  });

  it("is false for asymmetric shapes", () => {
    for (const shape of ASYMMETRIC_SHAPES) expect(isSymmetric(shape)).toBe(false);
    expect(isSymmetric("molten")).toBe(false);
  });
});

describe("shape lists", () => {
  it("has the 8 shapes of stage 4 (no signet, no ribbon), with no overlap", () => {
    expect([...SYMMETRIC_SHAPES]).toEqual(["band", "facet", "hammer", "barrel"]);
    expect([...ASYMMETRIC_SHAPES]).toEqual(["offset", "cluster", "crown", "molten"]);
    expect(new Set(RING_SHAPES).size).toBe(8);
  });
});
