import type { ReactNode } from "react";

/**
 * Page transition: the new page content fades in (see .page-enter in globals.css).
 * Plain CSS on a server component, no animation library; the animation is off with
 * prefers-reduced-motion. A template is re-created on every navigation, a layout is not.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
