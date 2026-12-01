// Single source of truth for constants. No imports on purpose:
// prisma/seed.ts runs through Node directly and reads this file.

export const BRAND_NAME = "HOLLOW SAINT";
/** Working days to make and finish a ring before it ships (the shipping page reads this). */
export const MAKING_DAYS = { min: 10, max: 15 } as const;

export const CONTACT_EMAIL = "studio@hollowsaint.example";

/** Public origin of the site (canonical links, sitemap, Open Graph). Set NEXT_PUBLIC_SITE_URL in production. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://hollowsaint.example").replace(/\/+$/, "");

// Navigation structure (labels live in the dictionaries under "nav").
export const NAV_ITEMS = [
  { href: "/constructor", key: "constructor" },
  { href: "/catalog", key: "catalog" },
  { href: "/about", key: "about" },
] as const;

export const INFORMATION_ITEMS = [
  { href: "/about", key: "about" },
  { href: "/shipping", key: "shipping" },
  { href: "/returns", key: "returns" },
  { href: "/privacy", key: "privacy" },
] as const;

// Home page: featured pieces (names live in pages.home.featured.items.<key>).
export const FEATURED_PIECES = [
  { slug: "meridian-band", key: "meridianBand" },
  { slug: "regent-signet", key: "regentSignet" },
  { slug: "offset-halo", key: "offsetHalo" },
  { slug: "molten-edge", key: "moltenEdge" },
] as const;

export const LOCALES = ["en", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

// Money: prices are integer pence (GBP) and already include VAT.
export const CURRENCY_SYMBOL = "£";
export const VAT_PERCENT = 20;
export const PRICE_NUMBER_LOCALE: Record<Locale, string> = {
  en: "en-GB",
  ru: "en-GB", // same "£129.00" format for Russian
};
export const PRICE_MIN_PENCE = 12000;
export const PRICE_MAX_PENCE = 89000;

// Ring configuration ranges and enums.
export const RING_PARAM_MIN = 0;
export const RING_PARAM_MAX = 1;
export const ENGRAVING_MAX_LENGTH = 15;
/**
 * Engraving: Latin and Cyrillic letters, digits, space, hyphen and apostrophe (straight or
 * curly). No emoji, no other symbols. The length limit is checked separately.
 */
export const ENGRAVING_PATTERN = /^[\p{Script=Latin}\p{Script=Cyrillic}0-9 '’-]*$/u;
export const SYMMETRIC_SHAPES = ["band", "facet", "hammer", "barrel"] as const;
export const ASYMMETRIC_SHAPES = ["offset", "cluster", "crown", "molten"] as const;
export const RING_SHAPES = [...SYMMETRIC_SHAPES, ...ASYMMETRIC_SHAPES] as const;
export type RingShape = (typeof RING_SHAPES)[number];

/**
 * Shapes removed in stages 3.3, 3.4 and 4 and the shape each one turns into when an old config is read.
 * (`crystal` was not in the removal list, but it is not one of the eight shapes either.)
 */
export const LEGACY_SHAPE_MAP = {
  twin: "band",
  stack: "band",
  braid: "band",
  crystal: "facet",
  melt: "cluster",
  pool: "cluster",
  bubble: "cluster",
  branch: "cluster",
  twist: "offset",
  gap: "offset",
  // Stage 3.4: lace was removed.
  lace: "cluster",
  // Stage 4: signet and ribbon were removed (8 shapes remain).
  signet: "band",
  ribbon: "offset",
} as const satisfies Record<string, RingShape>;

export function isSymmetric(shape: RingShape): boolean {
  return (SYMMETRIC_SHAPES as readonly string[]).includes(shape);
}
export const RING_METALS = [
  "silver",
  "yellow_gold",
  "rose_gold",
  "white_gold",
  "black_rhodium",
] as const;
/** Stone types. "No stone" is not a type: an empty seat is simply missing from `stones`. */
export const RING_STONE_TYPES = ["black", "red", "white", "amethyst", "citrine", "garnet"] as const;
export type RingStoneType = (typeof RING_STONE_TYPES)[number];
/** Number of seats ("slots") for stones on one ring. */
export const MAX_STONES = 6;
/**
 * Stone size: the config stores a 0.3..1 size that maps linearly to a 3..6 mm diameter
 * (0.3 = 3 mm, 1 = 6 mm).
 */
export const STONE_SIZE_MIN = 0.3;
export const STONE_SIZE_MAX = 1;
export const STONE_SIZE_MM = { min: 3, max: 6 } as const;
export const RING_CUTS = ["round", "cabochon"] as const;
export const RING_FINISHES = ["polished", "matte", "patina"] as const;
export const UK_RING_SIZES = [
  "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
] as const;
export type UkRingSize = (typeof UK_RING_SIZES)[number];

/**
 * Inside circumference (mm) of the UK sizes H..Z, as UK jewellers publish it for the metric
 * scale that replaced the imperial one in BS 6820:1987 (one size = about 1.25 mm of
 * circumference; size C = 40 mm). Source: the UK retailer size guides listed in the
 * constructor README (Beaverbrooks, Goldsmiths, Mappin & Webb agree on these numbers).
 */
export const UK_RING_CIRCUMFERENCE_MM: Record<UkRingSize, number> = {
  H: 46.8, I: 48.0, J: 48.7, K: 50.0, L: 51.2, M: 52.5, N: 53.8, O: 55.1, P: 56.3, Q: 57.6,
  R: 58.9, S: 60.2, T: 61.4, U: 62.7, V: 64.0, W: 65.3, X: 66.6, Y: 67.8, Z: 68.5,
};

/** The size the constructor started with (stage 3): inside diameter 17.3 mm. */
export const UK_REFERENCE_DIAMETER_MM = 17.3;

/**
 * Inside diameter (mm) used by the 3D model: the official diameter (circumference / pi) plus
 * a constant 0.59 mm, so that size M stays 17.3 mm as in stage 3. The official M is 16.71 mm;
 * the difference is a documented assumption (see README), and the steps between sizes are the
 * official ones. Rounded to 0.01 mm.
 */
export const UK_RING_INNER_DIAMETER_MM: Record<UkRingSize, number> = {
  H: 15.49, I: 15.87, J: 16.09, K: 16.5, L: 16.89, M: 17.3, N: 17.71, O: 18.13, P: 18.51, Q: 18.92,
  R: 19.34, S: 19.75, T: 20.13, U: 20.55, V: 20.96, W: 21.37, X: 21.79, Y: 22.17, Z: 22.39,
};

/**
 * Order statuses. Stage 6 added `paid_simulated` (the demo "payment": nothing is charged),
 * `processing` and `delivered`. `pending` and `paid` stay for compatibility with stage 1.
 */
export const ORDER_STATUSES = [
  "pending",
  "paid",
  "paid_simulated",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
/**
 * Allowed status changes in the admin area (from -> list of allowed next statuses).
 * The order only moves forward along the real life of a ring: paid -> in production -> shipped
 * -> delivered. It can be cancelled until it has left the workshop (so not once it is `shipped`):
 * after that the goods are on the road and a return is a different process. `delivered` and
 * `cancelled` are final. `pending` and `paid` are stage-1 statuses that the demo checkout never
 * creates; they are kept so old rows can still move on. The server checks this table on every
 * change, whatever the browser sends.
 */
export const ORDER_TRANSITIONS = {
  pending: ["paid", "paid_simulated", "cancelled"],
  paid: ["processing", "cancelled"],
  paid_simulated: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
} as const satisfies Record<OrderStatus, readonly OrderStatus[]>;

// Admin area (stage 7).
export const ADMIN_COOKIE_NAME = "hs_admin";
export const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
export const ADMIN_LOGIN_MAX_FAILURES = 5;
export const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const ADMIN_ORDERS_PAGE_SIZE = 20;

/** The status of an order created by the demo checkout. */
export const ORDER_STATUS_AFTER_DEMO_PAYMENT: OrderStatus = "paid_simulated";

// Shipping (prices in pence, VAT included, like every price on the site).
export const SHIPPING_METHOD_IDS = ["standard", "express"] as const;
export type ShippingMethodId = (typeof SHIPPING_METHOD_IDS)[number];
export const SHIPPING_METHODS = {
  standard: { pence: 600, minDays: 3, maxDays: 5 },
  express: { pence: 1400, minDays: 1, maxDays: 2 },
} as const satisfies Record<ShippingMethodId, { pence: number; minDays: number; maxDays: number }>;
/** Standard shipping is free when the items cost at least this much (£250). Express is never free. */
export const FREE_STANDARD_SHIPPING_FROM_PENCE = 25000;

export const SHIPPING_COUNTRY = "United Kingdom";

// Cart and order limits (the browser cart and the server check use the same numbers).
export const ORDER_MAX_LINES = 20;
export const ORDER_MAX_QUANTITY = 5;
