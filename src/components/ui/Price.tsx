import { useLocale } from "next-intl";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/money";

type PriceProps = { pence: number; locale?: string; className?: string };

export function Price({ pence, locale, className }: PriceProps) {
  const currentLocale = useLocale();
  return (
    <span className={cn("font-mono text-sm tabular-nums tracking-[0.04em] text-text", className)}>
      {formatPrice(pence, locale ?? currentLocale)}
    </span>
  );
}
