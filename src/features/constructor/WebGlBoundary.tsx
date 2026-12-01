"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface WebGlBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

/** Catches crashes in the 3D scene so the rest of the page keeps working. */
export class WebGlBoundary extends Component<WebGlBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn("3D scene failed", error.message, info.componentStack);
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
