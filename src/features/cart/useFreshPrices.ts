"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

const responseSchema = z.object({
  products: z.record(
    z.string(),
    z.object({ pricePence: z.number().int().min(0), nameEn: z.string(), nameRu: z.string() }),
  ),
});

type FreshProduct = z.infer<typeof responseSchema>["products"][string];
/** `null` until the answer arrives, or when the request failed (the cart then shows the last seen prices). */
type FreshProducts = Record<string, FreshProduct> | null;

/** Asks the server for the current database prices of the ready rings in the cart. Display only. */
export function useFreshPrices(slugs: readonly string[], enabled: boolean): FreshProducts {
  const [fresh, setFresh] = useState<FreshProducts>(null);
  const key = [...new Set(slugs)].sort().join(",");

  useEffect(() => {
    if (!enabled) return;
    if (key === "") {
      setFresh({});
      return;
    }
    const controller = new AbortController();
    fetch(`/api/cart/prices?slugs=${encodeURIComponent(key)}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((json: unknown) => {
        const parsed = responseSchema.safeParse(json);
        setFresh(parsed.success ? parsed.data.products : null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFresh(null);
      });
    return () => controller.abort();
  }, [key, enabled]);

  return fresh;
}
