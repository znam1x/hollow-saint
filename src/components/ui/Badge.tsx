import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center border border-muted px-3 py-1.5 font-mono text-[0.7rem] uppercase leading-none tracking-[0.16em] text-text",
        className,
      )}
      {...props}
    />
  );
}
