import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type ContainerProps = HTMLAttributes<HTMLDivElement> & {
  /** Turns the container into the 12-column grid (4 columns on mobile). */
  grid?: boolean;
};

export function Container({ grid = false, className, ...props }: ContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[1440px] px-5 md:px-10",
        grid && "grid grid-cols-4 gap-x-4 md:grid-cols-12 md:gap-x-6",
        className,
      )}
      {...props}
    />
  );
}
