import { describe, expect, it } from "vitest";
import { matchesQuery, parseCatalogQuery, sortEntries, type CatalogEntry } from "../../src/features/catalog/filters";
import type { RingConfig } from "../../src/lib/schemas/ring-config";

const entry = (shape: RingConfig["shape"], metal: RingConfig["metal"], pricePence: number): CatalogEntry => ({
  pricePence,
  config: {
    shape, thickness: 0.5, width: 0.5, twist: 0, melt: 0, bend: 0, asymmetry: 0.6, metal, stones: [], finish: "polished", ukSize: "M",
  },
});

const items = [
  entry("band", "silver", 12000),
  entry("facet", "white_gold", 34900),
  entry("offset", "rose_gold", 42900),
  entry("molten", "silver", 24900),
  entry("crown", "white_gold", 89000),
];

const prices = (query: ReturnType<typeof parseCatalogQuery>) => sortEntries(items.filter((item) => matchesQuery(item, query)), query.sort).map((item) => item.pricePence);

describe("catalog searchParams validation", () => {
  it("gives the defaults for an empty query", () => {
    expect(parseCatalogQuery({})).toEqual({ type: "all", metal: "all", min: null, max: null, sort: "price_asc" });
  });

  it("accepts valid values", () => {
    expect(parseCatalogQuery({ type: "symmetric", metal: "rose_gold", min: "100", max: "500", sort: "price_desc" })).toEqual({
      type: "symmetric", metal: "rose_gold", min: 100, max: 500, sort: "price_desc",
    });
  });

  it("falls back to the default for garbage and never throws", () => {
    const query = parseCatalogQuery({ type: "<script>", metal: "platinum", min: "-5", max: "abc", sort: "random" });
    expect(query).toEqual({ type: "all", metal: "all", min: null, max: null, sort: "price_asc" });
  });

  it("rejects decimals, huge numbers, exponent notation and empty strings for prices", () => {
    for (const bad of ["1.5", "99999999", "1e3", "", " 5", "0x10", "10000000"]) {
      expect(parseCatalogQuery({ min: bad }).min, bad).toBeNull();
    }
    expect(parseCatalogQuery({ min: "0" }).min).toBe(0);
    expect(parseCatalogQuery({ min: "10000" }).min).toBe(10000);
    expect(parseCatalogQuery({ min: "10001" }).min).toBeNull();
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseCatalogQuery({ type: ["asymmetric", "symmetric"] }).type).toBe("asymmetric");
  });

  it("swaps min and max when they are the wrong way round", () => {
    const query = parseCatalogQuery({ min: "500", max: "100" });
    expect([query.min, query.max]).toEqual([100, 500]);
  });
});

describe("catalog filtering and sorting", () => {
  it("sorts by price, both ways", () => {
    expect(prices(parseCatalogQuery({}))).toEqual([12000, 24900, 34900, 42900, 89000]);
    expect(prices(parseCatalogQuery({ sort: "price_desc" }))).toEqual([89000, 42900, 34900, 24900, 12000]);
  });

  it("filters symmetric and asymmetric shapes by the config", () => {
    expect(prices(parseCatalogQuery({ type: "symmetric" }))).toEqual([12000, 34900]);
    expect(prices(parseCatalogQuery({ type: "asymmetric" }))).toEqual([24900, 42900, 89000]);
  });

  it("filters by metal", () => {
    expect(prices(parseCatalogQuery({ metal: "silver" }))).toEqual([12000, 24900]);
    expect(prices(parseCatalogQuery({ metal: "black_rhodium" }))).toEqual([]);
  });

  it("filters by price in pounds, both ends included", () => {
    expect(prices(parseCatalogQuery({ min: "249", max: "429" }))).toEqual([24900, 34900, 42900]);
    expect(prices(parseCatalogQuery({ min: "890" }))).toEqual([89000]);
    expect(prices(parseCatalogQuery({ max: "119" }))).toEqual([]);
  });

  it("combines the filters", () => {
    expect(prices(parseCatalogQuery({ type: "asymmetric", metal: "white_gold", max: "900" }))).toEqual([89000]);
  });
});
