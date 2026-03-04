/**
 * Shared vi.mock factory for next/dynamic.
 *
 * next/dynamic with `ssr: false` won't render in jsdom.
 * This replaces it with React.lazy + Suspense so lazy-loaded
 * components resolve in tests (use `waitFor` after render).
 *
 * Usage:
 *   vi.mock("next/dynamic", () => mockNextDynamic());
 */
import React from "react";

export function mockNextDynamic() {
  return {
    __esModule: true,
    default: (
      loader: () => Promise<{ default: React.ComponentType }>,
    ) => {
      const LazyComponent = React.lazy(loader);
      return function DynamicMock(props: Record<string, unknown>) {
        return React.createElement(
          React.Suspense,
          { fallback: null },
          React.createElement(LazyComponent, props),
        );
      };
    },
  };
}
