import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type TextVariant = "body" | "muted" | "mono";

const variants: Record<TextVariant, string> = {
  body: "text-base leading-relaxed text-text",
  muted: "text-base leading-relaxed text-muted",
  mono: "font-mono text-xs uppercase tracking-[0.16em] text-muted",
};

type TextProps = HTMLAttributes<HTMLParagraphElement> & {
  variant?: TextVariant;
  as?: "p" | "span" | "div";
};

export function Text({ variant = "body", as: Component = "p", className, ...props }: TextProps) {
  return <Component className={cn(variants[variant], className)} {...props} />;
}
