"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Seconds. */
  delay?: number;
  /** Start offset in pixels. */
  distance?: number;
};

/**
 * Fade and small upward shift when the block enters the viewport.
 * With prefers-reduced-motion the block is forced visible by CSS (also before hydration)
 * and the transition duration is 0.
 */
export function Reveal({ children, className, delay = 0, distance = 14 }: RevealProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`${className ?? ""} motion-reduce:opacity-100! motion-reduce:transform-none!`}
      initial={{ opacity: 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
