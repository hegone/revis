"use client";

import { useState, useRef, useCallback, useEffect } from "react";

export type CodexSaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const DEBOUNCE_MS = 1_000;
const SAVED_DISPLAY_MS = 2_000;

interface UseCodexAutoSaveOptions {
  saveFn: (payload: Record<string, unknown>) => Promise<{ success: boolean }>;
}

interface UseCodexAutoSaveReturn {
  saveState: CodexSaveState;
  queueSave: (payload: Record<string, unknown>) => void;
  flush: () => Promise<void>;
}

export function useCodexAutoSave({
  saveFn,
}: UseCodexAutoSaveOptions): UseCodexAutoSaveReturn {
  const [saveState, setSaveState] = useState<CodexSaveState>("idle");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<Record<string, unknown> | null>(null);
  const isSavingRef = useRef(false);
  const saveFnRef = useRef(saveFn);
  saveFnRef.current = saveFn;

  const executeSave = useCallback(async () => {
    const payload = pendingRef.current;
    if (!payload || isSavingRef.current) return;

    pendingRef.current = null;
    isSavingRef.current = true;
    setSaveState("saving");

    try {
      const result = await saveFnRef.current(payload);
      if (result.success) {
        setSaveState("saved");
        setTimeout(() => {
          setSaveState((prev) => (prev === "saved" ? "idle" : prev));
        }, SAVED_DISPLAY_MS);
      } else {
        setSaveState("error");
      }
    } catch {
      setSaveState("error");
    } finally {
      isSavingRef.current = false;
      // If new changes queued during save, schedule another save
      if (pendingRef.current) {
        timerRef.current = setTimeout(() => void executeSave(), DEBOUNCE_MS);
      }
    }
  }, []);

  const queueSave = useCallback(
    (payload: Record<string, unknown>) => {
      pendingRef.current = payload;
      setSaveState("dirty");

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => void executeSave(), DEBOUNCE_MS);
    },
    [executeSave],
  );

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    await executeSave();
  }, [executeSave]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { saveState, queueSave, flush };
}
