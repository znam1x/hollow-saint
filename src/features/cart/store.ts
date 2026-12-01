"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { RingConfig } from "@/lib/schemas/ring-config";
import { addLine, makeCustomLine, makeReadyLine, removeLine, setLineQuantity, type AddStatus } from "./logic";
import { CART_STORAGE_KEY, type CartLine } from "./schema";
import { parseStoredCart } from "./storage";

type CartState = {
  lines: CartLine[];
  /** True once localStorage has been read in the browser (the server and the first render see an empty cart). */
  hydrated: boolean;
  addReady: (productSlug: string, size: RingConfig["ukSize"], quantity: number, pricePence: number) => AddStatus;
  addCustom: (config: RingConfig, quantity?: number) => AddStatus;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  markHydrated: () => void;
};

/** localStorage with validation on read: corrupt data is dropped, not thrown. */
const validatingStorage = {
  getItem: (name: string) => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(name);
    } catch {
      raw = null;
    }
    return JSON.stringify({ state: { lines: parseStoredCart(raw) }, version: 0 });
  },
  setItem: (name: string, value: string) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Storage full or blocked: the cart still works in memory.
    }
  },
  removeItem: (name: string) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      // ignore
    }
  },
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      hydrated: false,
      addReady: (productSlug, size, quantity, pricePence) => {
        const result = addLine(get().lines, makeReadyLine(productSlug, size, quantity, pricePence));
        set({ lines: result.lines });
        return result.status;
      },
      addCustom: (config, quantity = 1) => {
        const result = addLine(get().lines, makeCustomLine(config, quantity));
        set({ lines: result.lines });
        return result.status;
      },
      setQuantity: (key, quantity) => set((state) => ({ lines: setLineQuantity(state.lines, key, quantity) })),
      remove: (key) => set((state) => ({ lines: removeLine(state.lines, key) })),
      clear: () => set({ lines: [] }),
      markHydrated: () => set({ hydrated: true }),
    }),
    {
      name: CART_STORAGE_KEY,
      storage: createJSONStorage(() => validatingStorage),
      partialize: (state) => ({ lines: state.lines }),
      skipHydration: true,
    },
  ),
);

/** Reads localStorage once. Called by the header counter, which is on every page. */
export async function hydrateCart(): Promise<void> {
  await useCartStore.persist.rehydrate();
  useCartStore.getState().markHydrated();
}
