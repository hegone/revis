import { describe, expect, it } from "vitest";
import { getRequestScopedWaitUntil } from "./next-request-wait-until";

describe("getRequestScopedWaitUntil", () => {
  it("returns null when request context is not available", () => {
    const waitUntil = getRequestScopedWaitUntil();
    expect(waitUntil).toBeNull();
  });

  it("returns waitUntil when Next request context exposes it", async () => {
    const waitUntilSpy = (promise: Promise<unknown>) => promise;
    const requestContextSymbol = Symbol.for("@next/request-context");

    Reflect.set(globalThis, requestContextSymbol, {
      get: () => ({ waitUntil: waitUntilSpy }),
    });

    try {
      const waitUntil = getRequestScopedWaitUntil();
      expect(waitUntil).toBe(waitUntilSpy);
    } finally {
      Reflect.deleteProperty(globalThis, requestContextSymbol);
    }
  });

  it("returns null when request context shape is unexpected", () => {
    const requestContextSymbol = Symbol.for("@next/request-context");

    Reflect.set(globalThis, requestContextSymbol, {
      get: () => ({ waitUntil: "not-a-function" }),
    });

    try {
      const waitUntil = getRequestScopedWaitUntil();
      expect(waitUntil).toBeNull();
    } finally {
      Reflect.deleteProperty(globalThis, requestContextSymbol);
    }
  });
});
