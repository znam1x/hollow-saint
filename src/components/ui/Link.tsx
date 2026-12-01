import type { ComponentProps } from "react";
import { Link as IntlLink } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

/** Uppercase tracked link; the underline draws from left to right on hover. */
export const linkStyles =
  "relative inline-block text-xs font-medium uppercase tracking-[0.16em] text-muted transition-colors duration-200 " +
  "hover:text-text motion-reduce:transition-none " +
  "after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 " +
  "after:bg-accent-hover after:transition-transform after:duration-200 hover:after:scale-x-100 " +
  "motion-reduce:after:transition-none";

export function Link({ className, ...props }: ComponentProps<typeof IntlLink>) {
  return <IntlLink className={cn(linkStyles, className)} {...props} />;
}
