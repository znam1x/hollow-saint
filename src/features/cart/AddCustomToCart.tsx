"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { buttonStyles } from "@/components/ui";
import { useConstructorStore } from "../constructor/store";
import { AddStatusMessage } from "./AddStatusMessage";
import type { AddStatus } from "./logic";
import { useCartStore } from "./store";

/** "Add to cart" in the constructor: one custom ring, size taken from the config. */
export function AddCustomToCart() {
  const t = useTranslations("cart");
  const addCustom = useCartStore((state) => state.addCustom);
  const [status, setStatus] = useState<AddStatus | null>(null);

  return (
    <div className="mt-3">
      <button
        type="button"
        data-testid="add-custom"
        className={`${buttonStyles("primary", "sm")} w-full`}
        onClick={() => setStatus(addCustom(useConstructorStore.getState().config, 1))}
      >
        {t("add")}
      </button>
      <div className="mt-2">
        <AddStatusMessage status={status} />
      </div>
    </div>
  );
}
