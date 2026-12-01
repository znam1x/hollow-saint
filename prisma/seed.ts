import { PrismaClient } from "@prisma/client";
import { isSymmetric } from "../src/lib/constants.ts";
import { ringConfigSchema, type RingConfig } from "../src/lib/schemas/ring-config.ts";

type SeedRing = {
  slug: string;
  nameEn: string;
  nameRu: string;
  descriptionEn: string;
  descriptionRu: string;
  basePricePence: number;
  config: RingConfig;
};

const rings: SeedRing[] = [
  {
    slug: "meridian-band",
    nameEn: "Meridian Band",
    nameRu: "Кольцо «Меридиан»",
    descriptionEn: "A narrow silver band, exact and level. One line around the finger.",
    descriptionRu: "Узкая серебряная лента, точная и ровная. Одна линия вокруг пальца.",
    basePricePence: 12000,
    config: { shape: "band", thickness: 0.3, width: 0.4, twist: 0, melt: 0, bend: 0, asymmetry: 0.6, metal: "silver", stones: [], finish: "polished", ukSize: "M" },
  },
  {
    slug: "regent-signet",
    nameEn: "Regent Signet",
    nameRu: "Печатка «Регент»",
    descriptionEn: "A flat-faced signet in black rhodium, cut square and left blank for a mark.",
    descriptionRu: "Печатка с плоской площадкой из чёрного родия, строгой формы, под вашу метку.",
    basePricePence: 28900,
    config: { shape: "band", thickness: 0.7, width: 0.8, twist: 0, melt: 0, bend: 0, asymmetry: 0.6, metal: "black_rhodium", stones: [], finish: "matte", engraving: "HS", ukSize: "P" },
  },
  {
    slug: "prism-facet",
    nameEn: "Prism Facet",
    nameRu: "Кольцо «Призма»",
    descriptionEn: "White gold set with a single clear stone, faceted on every plane.",
    descriptionRu: "Белое золото с одним прозрачным камнем, огранённым по всем плоскостям.",
    basePricePence: 34900,
    config: { shape: "facet", thickness: 0.4, width: 0.5, twist: 0, melt: 0, bend: 0, asymmetry: 0.6, metal: "white_gold", stones: [{ slot: 0, stone: "white", cut: "round", size: 0.5 }], finish: "polished", ukSize: "K" },
  },
  {
    slug: "twin-line",
    nameEn: "Twin Line",
    nameRu: "Кольцо «Две линии»",
    descriptionEn: "Two parallel bands of yellow gold, joined at a single seam.",
    descriptionRu: "Две параллельные ленты из жёлтого золота, соединённые одним швом.",
    basePricePence: 19900,
    config: { shape: "hammer", thickness: 0.35, width: 0.6, twist: 0, melt: 0, bend: 0, asymmetry: 0.6, metal: "yellow_gold", stones: [], finish: "polished", ukSize: "L" },
  },
  {
    slug: "offset-halo",
    nameEn: "Offset Halo",
    nameRu: "Кольцо «Смещение»",
    descriptionEn: "Rose gold with a deep red stone placed off centre, balanced by empty space.",
    descriptionRu: "Розовое золото с глубоким красным камнем, смещённым от центра и уравновешенным пустотой.",
    basePricePence: 42900,
    config: { shape: "offset", thickness: 0.5, width: 0.6, twist: 0, melt: 0.1, bend: 0, asymmetry: 0.6, metal: "rose_gold", stones: [{ slot: 0, stone: "red", cut: "cabochon", size: 0.5 }], finish: "polished", ukSize: "N" },
  },
  {
    slug: "molten-edge",
    nameEn: "Molten Edge",
    nameRu: "Кольцо «Кромка»",
    descriptionEn: "Silver with one edge softened by heat, finished with a dark patina.",
    descriptionRu: "Серебро с одной кромкой, смягчённой жаром, с тёмной патиной.",
    basePricePence: 24900,
    config: { shape: "molten", thickness: 0.5, width: 0.55, twist: 0, melt: 0.8, bend: 0, asymmetry: 0.6, metal: "silver", stones: [], finish: "patina", ukSize: "M" },
  },
  {
    slug: "torque",
    nameEn: "Torque",
    nameRu: "Кольцо «Торк»",
    descriptionEn: "A single strand of yellow gold, shifted off the axis of the finger, matte finish.",
    descriptionRu: "Одна нить жёлтого золота, смещённая с оси пальца, матовая отделка.",
    basePricePence: 56900,
    config: { shape: "offset", thickness: 0.45, width: 0.5, twist: 0, melt: 0, bend: 0, asymmetry: 0.6, metal: "yellow_gold", stones: [], finish: "matte", ukSize: "M" },
  },
  {
    slug: "open-circuit",
    nameEn: "Open Circuit",
    nameRu: "Кольцо «Разрыв»",
    descriptionEn: "White gold left open at one point, with a black stone on each side of the gap.",
    descriptionRu: "Белое золото, разомкнутое в одной точке, с чёрным камнем по обе стороны разрыва.",
    basePricePence: 89000,
    config: { shape: "crown", thickness: 0.6, width: 0.7, twist: 0, melt: 0, bend: 0, asymmetry: 0.6, metal: "white_gold", stones: [{ slot: 0, stone: "black", cut: "round", size: 0.5 }], finish: "polished", engraving: "OPEN", ukSize: "R" },
  },
];

async function main(): Promise<void> {
  const symmetric = rings.filter((ring) => isSymmetric(ring.config.shape)).length;
  if (symmetric !== 4 || rings.length - symmetric !== 4) {
    throw new Error(`Seed must contain 4 symmetric and 4 asymmetric rings, got ${symmetric}/${rings.length - symmetric}`);
  }

  const prisma = new PrismaClient();
  try {
    for (const ring of rings) {
      const config = JSON.stringify(ringConfigSchema.parse(ring.config));
      const data = {
        nameEn: ring.nameEn,
        nameRu: ring.nameRu,
        descriptionEn: ring.descriptionEn,
        descriptionRu: ring.descriptionRu,
        basePricePence: ring.basePricePence,
        config,
      };
      await prisma.product.upsert({
        where: { slug: ring.slug },
        update: data,
        create: { slug: ring.slug, ...data },
      });
    }
    // Remove rings from earlier seeds (stage 1 used different slugs and shapes).
    await prisma.product.deleteMany({ where: { slug: { notIn: rings.map((ring) => ring.slug) } } });
    console.log(`Seeded ${rings.length} products (${symmetric} symmetric, ${rings.length - symmetric} asymmetric)`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
