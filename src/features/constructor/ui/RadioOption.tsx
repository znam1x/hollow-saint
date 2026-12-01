import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface RadioOptionProps {
  name: string;
  value: string;
  checked: boolean;
  onSelect: (value: string) => void;
  testId?: string;
  className?: string;
  /** "row" is a list line with an underline; "tile" is a small box for grids. */
  variant?: "row" | "tile";
  children: ReactNode;
}

/** A native radio input hidden visually inside a label. The label shows the selected state. */
export function RadioOption({
  name,
  value,
  checked,
  onSelect,
  testId,
  className,
  variant = "row",
  children,
}: RadioOptionProps) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer border transition-colors duration-200 motion-reduce:transition-none",
        variant === "row" ? "items-center gap-3 border-x-0 border-t-0 px-1 py-3 text-sm" : "flex-col gap-1 p-2.5 text-xs",
        "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-silver",
        checked
          ? "border-accent bg-accent text-text [&_.text-muted]:text-text/80"
          : "border-hairline text-muted hover:border-accent-hover hover:text-text",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        data-testid={testId}
        className="sr-only"
      />
      {children}
    </label>
  );
}
