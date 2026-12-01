import { create } from "zustand";
import { MAX_STONES, RING_PARAM_MAX, RING_PARAM_MIN, STONE_SIZE_MAX, STONE_SIZE_MIN } from "@/lib/constants";
import { engravingForConfig } from "./engraving";
import { ringConfigSchema, type RingConfig, type RingStone } from "@/lib/schemas/ring-config";

export type RingParam = "thickness" | "width" | "melt" | "bend" | "asymmetry" | "twist";

const DEFAULT_STONE_SIZE = 0.5;

export const DEFAULT_RING_CONFIG: RingConfig = {
  shape: "band",
  thickness: 0.5,
  width: 0.5,
  twist: 0,
  melt: 0,
  bend: 0,
  asymmetry: 0.6,
  metal: "silver",
  stones: [],
  finish: "polished",
  ukSize: "M",
};

type StoneProps = Partial<Pick<RingStone, "stone" | "cut" | "size">>;

interface ConstructorState {
  config: RingConfig;
  /** True while a slider is being dragged: the scene uses low-quality geometry. */
  dragging: boolean;
  setShape: (shape: RingConfig["shape"]) => void;
  setParam: (param: RingParam, value: number) => void;
  /** Wave bend, clamped to 0..1. */
  setBend: (value: number) => void;
  setMetal: (metal: RingConfig["metal"]) => void;
  setFinish: (finish: RingConfig["finish"]) => void;
  /** Engraving text as typed. Text that is too long or has bad characters is ignored (the form shows the error). */
  setEngraving: (text: string) => void;
  setUkSize: (size: RingConfig["ukSize"]) => void;
  /** Replaces the whole config (a shared link). The config must already be validated. */
  loadConfig: (config: RingConfig) => void;
  /** True when the link in the address bar could not be read: the default ring is shown instead. */
  linkInvalid: boolean;
  /** null until the browser has been checked; false hides the image button. */
  webgl: boolean | null;
  setWebgl: (webgl: boolean) => void;
  setLinkInvalid: (invalid: boolean) => void;
  /** Puts a stone into the first free slot. Does nothing when all slots are taken. */
  addStone: (stone: RingStone["stone"], cut: RingStone["cut"]) => void;
  removeStone: (slot: number) => void;
  setStoneProps: (slot: number, props: StoneProps) => void;
  clearStones: () => void;
  setDragging: (dragging: boolean) => void;
  reset: () => void;
}

function sameValue(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** Applies a patch and keeps the old config if the result does not pass the schema. */
function patched(config: RingConfig, patch: Partial<RingConfig>): RingConfig {
  const result = ringConfigSchema.safeParse({ ...config, ...patch });
  if (!result.success) return config;
  // Both key sets are compared: removing an optional field (the engraving) must count as a change.
  const keys = new Set([...Object.keys(result.data), ...Object.keys(config)]) as Set<keyof RingConfig>;
  const unchanged = [...keys].every((key) => sameValue(result.data[key], config[key]));
  return unchanged ? config : result.data;
}

function clampUnit(value: number): number {
  return Math.min(RING_PARAM_MAX, Math.max(RING_PARAM_MIN, value));
}

function firstFreeSlot(stones: readonly RingStone[]): number | null {
  for (let slot = 0; slot < MAX_STONES; slot++) {
    if (!stones.some((item) => item.slot === slot)) return slot;
  }
  return null;
}

export const useConstructorStore = create<ConstructorState>()((set) => ({
  config: DEFAULT_RING_CONFIG,
  dragging: false,
  linkInvalid: false,
  webgl: null,
  setWebgl: (webgl) => set({ webgl }),
  setShape: (shape) => set((state) => ({ config: patched(state.config, { shape }) })),
  setParam: (param, value) => {
    if (!Number.isFinite(value)) return;
    set((state) => ({ config: patched(state.config, { [param]: clampUnit(value) }) }));
  },
  setBend: (value) => {
    if (!Number.isFinite(value)) return;
    set((state) => ({ config: patched(state.config, { bend: clampUnit(value) }) }));
  },
  setMetal: (metal) => set((state) => ({ config: patched(state.config, { metal }) })),
  setFinish: (finish) => set((state) => ({ config: patched(state.config, { finish }) })),
  setEngraving: (text) =>
    set((state) => ({ config: patched(state.config, { engraving: engravingForConfig(text) }) })),
  setUkSize: (ukSize) => set((state) => ({ config: patched(state.config, { ukSize }) })),
  loadConfig: (config) => set({ config, dragging: false, linkInvalid: false }),
  setLinkInvalid: (linkInvalid) => set({ linkInvalid }),
  addStone: (stone, cut) =>
    set((state) => {
      const slot = firstFreeSlot(state.config.stones);
      if (slot === null) return state;
      const stones = [...state.config.stones, { slot, stone, cut, size: DEFAULT_STONE_SIZE }];
      return { config: patched(state.config, { stones }) };
    }),
  removeStone: (slot) =>
    set((state) => ({
      config: patched(state.config, { stones: state.config.stones.filter((item) => item.slot !== slot) }),
    })),
  setStoneProps: (slot, props) =>
    set((state) => {
      if (props.size !== undefined && !Number.isFinite(props.size)) return state;
      const size = props.size === undefined ? undefined : Math.min(STONE_SIZE_MAX, Math.max(STONE_SIZE_MIN, props.size));
      const stones = state.config.stones.map((item) =>
        item.slot === slot
          ? {
              ...item,
              ...(props.stone === undefined ? {} : { stone: props.stone }),
              ...(props.cut === undefined ? {} : { cut: props.cut }),
              ...(size === undefined ? {} : { size }),
            }
          : item,
      );
      return { config: patched(state.config, { stones }) };
    }),
  clearStones: () => set((state) => ({ config: patched(state.config, { stones: [] }) })),
  setDragging: (dragging) => set({ dragging }),
  reset: () => set({ config: DEFAULT_RING_CONFIG, dragging: false, linkInvalid: false }),
}));
