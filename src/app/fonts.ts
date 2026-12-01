import { Inter_Tight, JetBrains_Mono, Playfair_Display } from "next/font/google";

// All three families support latin and cyrillic.

// Headings.
const playfair = Playfair_Display({
  subsets: ["latin", "cyrillic"],
  variable: "--font-playfair",
  display: "swap",
});

// Body text and UI.
const interTight = Inter_Tight({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter-tight",
  display: "swap",
});

// Prices and numbers.
const jetbrains = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const fontClassName = [playfair.variable, interTight.variable, jetbrains.variable].join(" ");
