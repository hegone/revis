type WaitUntil = (promise: Promise<unknown>) => void;

type NextRequestContext = {
  get?: () =>
    | {
        waitUntil?: WaitUntil;
      }
    | undefined;
};

/**
 * Resolves request-scoped `waitUntil` from Next.js internals when available.
 *
 * Next.js does not currently expose a public API for obtaining request-scoped
 * background work hooks in this service layer, so this adapter isolates the
 * internal symbol access behind one function boundary.
 */
export function getRequestScopedWaitUntil(): WaitUntil | null {
  const requestContextSymbol = Symbol.for("@next/request-context");
  const requestContext = Reflect.get(globalThis, requestContextSymbol) as
    | NextRequestContext
    | undefined;
  const waitUntil = requestContext?.get?.()?.waitUntil;

  return typeof waitUntil === "function" ? waitUntil : null;
}
