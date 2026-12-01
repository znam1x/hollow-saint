import { useId, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  id?: string;
};

export function Input({ label, hint, error, id, className, ...props }: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error || hint ? `${inputId}-description` : undefined;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "border-0 border-b bg-transparent px-0 py-3 text-base text-text placeholder:text-muted",
          "transition-colors duration-200 motion-reduce:transition-none",
          "hover:border-muted focus-visible:border-silver disabled:cursor-not-allowed disabled:opacity-40",
          error ? "border-accent-hover" : "border-hairline",
          className,
        )}
        {...props}
      />
      {error || hint ? (
        <p id={describedBy} className={cn("pt-1 text-sm", error ? "text-text" : "text-muted")}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}
