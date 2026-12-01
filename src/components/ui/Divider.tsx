import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Divider({ className, ...props }: HTMLAttributes<HTMLHRElement>) {
  return <hr className={cn("h-0 border-0 border-t border-hairline", className)} {...props} />;
}
