"use client";

import { useEffect, useRef } from "react";
import { decodeConfig, encodeConfig, LINK_PARAM } from "./link";
import { useConstructorStore } from "./store";

const WRITE_DELAY_MS = 300;

/**
 * Keeps the address bar and the ring in step:
 * - on first load the `c` parameter is read, validated (length, base64url, JSON, schema) and
 *   applied; a bad value leaves the default ring and shows a message (the page never crashes);
 * - afterwards every change of the ring is written back to `?c=` (replaceState, no new history
 *   entry), so "Copy link" can copy the current address.
 * Renders nothing.
 */
export function LinkSync() {
  const config = useConstructorStore((state) => state.config);
  const loadConfig = useConstructorStore((state) => state.loadConfig);
  const setLinkInvalid = useConstructorStore((state) => state.setLinkInvalid);
  const ready = useRef(false);

  useEffect(() => {
    const value = new URL(window.location.href).searchParams.get(LINK_PARAM);
    if (value !== null) {
      const result = decodeConfig(value);
      if (result.ok) loadConfig(result.config);
      else setLinkInvalid(true);
    }
    ready.current = true;
  }, [loadConfig, setLinkInvalid]);

  useEffect(() => {
    if (!ready.current) return;
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.set(LINK_PARAM, encodeConfig(config));
      window.history.replaceState(window.history.state, "", url);
    }, WRITE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [config]);

  return null;
}
