import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "ghost";
export type ButtonSize = "md" | "sm";

export function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0 transition-transform duration-200 motion-reduce:transition-none", className)}
    >
      <path d="M2 8h11M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

const base =
  "group relative inline-flex min-h-11 items-center justify-center gap-3 text-xs font-medium uppercase tracking-[0.16em] " +
  "transition-colors duration-200 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-40";

const variants: Record<ButtonVariant, string> = {
  // Inverted flat fill; on hover it floods with the site's oxblood red.
  primary:
    "border border-text bg-text text-bg hover:border-accent hover:bg-accent hover:text-text " +
    "active:bg-accent-hover focus-visible:border-accent " +
    "disabled:hover:border-text disabled:hover:bg-text disabled:hover:text-bg",
  // Text link with an arrow and an underline that draws left to right in red.
  ghost:
    "px-0 py-2 text-text disabled:hover:text-text " +
    "after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-100 " +
    "after:bg-hairline after:transition-colors after:duration-200 hover:after:bg-accent-hover " +
    "before:absolute before:bottom-0 before:left-0 before:z-10 before:h-0.5 before:w-full before:origin-left before:scale-x-0 " +
    "before:bg-accent-hover before:transition-transform before:duration-300 hover:before:scale-x-100 " +
    "motion-reduce:before:transition-none motion-reduce:after:transition-none",
};

const sizes: Record<ButtonSize, string> = { md: "px-7 py-4", sm: "px-5 py-3" };

/** Class string for things that look like buttons but are links. Size applies to primary only. */
export function buttonStyles(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return cn(base, variants[variant], variant === "primary" && sizes[size]);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant = "primary", size = "md", className, type = "button", children, ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonStyles(variant, size), className)} {...props}>
      {children}
      {variant === "ghost" ? <ArrowIcon className="group-hover:translate-x-1" /> : null}
    </button>
  );
}
