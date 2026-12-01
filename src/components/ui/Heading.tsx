import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type HeadingVariant = "display" | "section" | "title" | "eyebrow";
type Tag = "h1" | "h2" | "h3" | "h4" | "p";

const defaultTag: Record<HeadingVariant, Tag> = {
  display: "h1",
  section: "h2",
  title: "h3",
  eyebrow: "p",
};

const styles: Record<HeadingVariant, string> = {
  display: "font-serif text-[clamp(2.5rem,7vw,7rem)] font-normal leading-[0.98] tracking-[-0.03em]",
  section: "font-serif text-[clamp(2rem,4vw,3.5rem)] font-normal leading-[1.05] tracking-[-0.02em]",
  title: "font-serif text-2xl font-normal leading-tight tracking-[-0.01em] md:text-3xl",
  eyebrow: "flex items-center gap-3 text-xs font-medium uppercase leading-none tracking-[0.18em] text-muted",
};

type HeadingProps = HTMLAttributes<HTMLHeadingElement> & {
  variant?: HeadingVariant;
  as?: Tag;
  /** Section number for the eyebrow variant, for example "01". */
  number?: string;
  children?: ReactNode;
};

export function Heading({ variant = "section", as, number, className, children, ...props }: HeadingProps) {
  const Component: ElementType = as ?? defaultTag[variant];
  return (
    <Component className={cn("text-text break-words", styles[variant], className)} {...props}>
      {variant === "eyebrow" ? (
        <>
          {number ? <span className="font-mono tabular-nums">{number}</span> : null}
          <span aria-hidden="true" className="h-px w-8 bg-accent" />
        </>
      ) : null}
      {children}
    </Component>
  );
}
