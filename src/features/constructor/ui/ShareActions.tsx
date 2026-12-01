"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { buttonStyles } from "@/components/ui/Button";
import { buildShareUrl } from "../link";
import { captureRing, snapshotFileName } from "../captureRegistry";
import { useConstructorStore } from "../store";

type Status = "copied" | "copyFailed" | "saved" | "saveFailed" | null;

/** "Copy link" and "Save image". The image button is hidden when WebGL is not available. */
export function ShareActions() {
  const t = useTranslations("configurator");
  const webgl = useConstructorStore((state) => state.webgl);
  const [status, setStatus] = useState<Status>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const show = (next: Status) => {
    setStatus(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(null), 4000);
  };

  const copyLink = async () => {
    // The address bar already holds the current config (see LinkSync); the link is built again
    // from the store so that it is right even if the bar has not been updated yet.
    const { config } = useConstructorStore.getState();
    const link = buildShareUrl(window.location.href, config);
    try {
      await navigator.clipboard.writeText(link);
      show("copied");
    } catch {
      show("copyFailed");
    }
  };

  const saveImage = async () => {
    const { config } = useConstructorStore.getState();
    try {
      const blob = await captureRing();
      if (!blob) {
        show("saveFailed");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = snapshotFileName(config.shape, config.metal);
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      show("saved");
    } catch {
      show("saveFailed");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={copyLink} data-testid="copy-link" className={buttonStyles("ghost", "md")}>
          {t("share.copyLink")}
        </button>
        {webgl ? (
          <button type="button" onClick={saveImage} data-testid="save-image" className={buttonStyles("ghost", "md")}>
            {t("share.saveImage")}
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" data-testid="share-status" className="mt-3 min-h-5 text-xs text-muted">
        {status ? t(`share.${status}`) : ""}
      </p>
    </div>
  );
}
