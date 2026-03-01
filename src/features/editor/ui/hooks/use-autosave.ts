"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import type { EditorSaveState, AutosavePayload } from "@/features/editor/types";
import { AUTOSAVE_DEBOUNCE_MS } from "@/features/editor/types";
import { logger } from "@/core/utils/logger";
import type { ApiResult } from "./use-editor-api";
import type { AutosaveResponse } from "@/features/editor/types";

type AutosaveResult = ApiResult<AutosaveResponse>;

interface UseAutosaveOptions {
  editor: Editor | null;
  workId: string;
  episodeId: string;
  initialVersion: number;
  autosaveFn: (payload: AutosavePayload) => Promise<AutosaveResult>;
  /** Endpoint path for sendBeacon flush on unmount/beforeunload */
  autosaveEndpoint: string;
  createSnapshotFn?: (trigger: "manual" | "autosave" | "analysis") => Promise<unknown>;
  consumeTimerDelta?: () => number;
  onSaveSuccess?: (savedAt: string, version: number) => void;
  onSaveError?: (code: string, message: string) => void;
}

interface UseAutosaveReturn {
  saveState: EditorSaveState;
  lastSavedAt: Date | null;
  currentVersion: number;
  triggerManualSave: () => Promise<boolean>;
  triggerSaveOnly: () => Promise<boolean>;
  retrySave: () => void;
  resetVersion: (newVersion: number) => void;
}

export function useAutosave({
  editor,
  workId,
  episodeId,
  initialVersion,
  autosaveFn,
  autosaveEndpoint,
  createSnapshotFn,
  consumeTimerDelta,
  onSaveSuccess,
  onSaveError,
}: UseAutosaveOptions): UseAutosaveReturn {
  const [saveState, setSaveState] = useState<EditorSaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [currentVersion, setCurrentVersion] = useState(initialVersion);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingRef = useRef(false);
  const saveStateRef = useRef(saveState);
  saveStateRef.current = saveState;

  // Keep latest references to avoid stale closures (updated in effects per React 19 rules)
  const autosaveFnRef = useRef(autosaveFn);
  const autosaveEndpointRef = useRef(autosaveEndpoint);
  const createSnapshotFnRef = useRef(createSnapshotFn);
  const consumeTimerDeltaRef = useRef(consumeTimerDelta);
  const onSaveSuccessRef = useRef(onSaveSuccess);
  const onSaveErrorRef = useRef(onSaveError);
  const editorRef = useRef(editor);
  const versionRef = useRef(currentVersion);
  const episodeKeyRef = useRef(`${workId}:${episodeId}`);

  const currentEpisodeKey = `${workId}:${episodeId}`;
  if (episodeKeyRef.current !== currentEpisodeKey) {
    episodeKeyRef.current = currentEpisodeKey;
    versionRef.current = initialVersion;
    // Do NOT reset saveStateRef here — render-time code runs before effect
    // cleanup, so flushOnExit() in the cleanup of the [workId, episodeId]
    // effect needs to see the OLD save state to flush pending changes.
  }

  useEffect(() => {
    autosaveFnRef.current = autosaveFn;
    autosaveEndpointRef.current = autosaveEndpoint;
    createSnapshotFnRef.current = createSnapshotFn;
    consumeTimerDeltaRef.current = consumeTimerDelta;
    onSaveSuccessRef.current = onSaveSuccess;
    onSaveErrorRef.current = onSaveError;
    editorRef.current = editor;
  });

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  // Reset autosave baseline when the active episode changes.
  useEffect(() => {
    clearDebounce();
    versionRef.current = initialVersion;
    saveStateRef.current = "idle";

    const syncTimer = window.setTimeout(() => {
      setCurrentVersion(initialVersion);
      setSaveState("idle");
    }, 0);

    return () => {
      window.clearTimeout(syncTimer);
    };
  }, [workId, episodeId, initialVersion, clearDebounce]);

  const executeSave = useCallback(async (snapshotTrigger: "manual" | "autosave" | null = null) => {
    const currentEditor = editorRef.current;
    if (!currentEditor || isSavingRef.current) return false;

    isSavingRef.current = true;
    setSaveState("saving");

    try {
      const contentJson = currentEditor.getJSON();
      const contentText = currentEditor.getText();
      const writingTimeDeltaSeconds = consumeTimerDeltaRef.current?.() ?? 0;

      const saveResult = await autosaveFnRef.current({
        contentJson,
        contentText,
        writingTimeDeltaSeconds,
        clientVersion: versionRef.current,
      });

      if (saveResult.success) {
        const savedAt = saveResult.data.savedAt;
        const nextVersion = saveResult.data.version;
        setCurrentVersion(nextVersion);
        versionRef.current = nextVersion;
        setLastSavedAt(new Date(savedAt));
        setSaveState("saved");
        onSaveSuccessRef.current?.(savedAt, nextVersion);

        // Snapshot failure should not affect save status
        if (snapshotTrigger) {
          try {
            await createSnapshotFnRef.current?.(snapshotTrigger);
          } catch (snapshotError: unknown) {
            logger.warn("autosave.snapshot_failed", { snapshotTrigger }, snapshotError);
          }
        }
        return true;
      } else {
        setSaveState("error");
        onSaveErrorRef.current?.(saveResult.error.code, saveResult.error.message);
        return false;
      }
    } finally {
      isSavingRef.current = false;
    }
  }, []);

  const startDebounce = useCallback(() => {
    clearDebounce();
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void executeSave(null);
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [clearDebounce, executeSave]);

  const triggerManualSave = useCallback(() => {
    clearDebounce();
    return executeSave("manual");
  }, [clearDebounce, executeSave]);

  const triggerSaveOnly = useCallback(() => {
    clearDebounce();
    return executeSave(null);
  }, [clearDebounce, executeSave]);

  const retrySave = useCallback(() => {
    setSaveState("idle");
    void executeSave();
  }, [executeSave]);

  // Subscribe to editor updates
  useEffect(() => {
    if (!editor) return;

    const onUpdate = () => {
      setSaveState("dirty");
      startDebounce();
    };

    editor.on("update", onUpdate);
    return () => {
      editor.off("update", onUpdate);
    };
  }, [editor, startDebounce]);

  // Fire-and-forget save when leaving the page (keepalive fetch survives navigation)
  const flushOnExit = useCallback(() => {
    const currentEditor = editorRef.current;
    const hasUnsavedChanges =
      saveStateRef.current === "dirty" ||
      saveStateRef.current === "saving" ||
      saveStateRef.current === "error" ||
      debounceTimerRef.current !== null;
    if (!currentEditor || !hasUnsavedChanges) return;

    const body = JSON.stringify({
      content_json: currentEditor.getJSON(),
      content_text: currentEditor.getText(),
      writing_time_delta_seconds: consumeTimerDeltaRef.current?.() ?? 0,
      client_version: versionRef.current,
    });

    // keepalive: true allows the request to outlive the page
    fetch(autosaveEndpointRef.current, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch((error: unknown) => {
      logger.warn("autosave.flush_on_exit_failed", undefined, error);
    });
  }, []);

  // Flush on unmount or when navigating to a different episode
  useEffect(() => {
    return () => {
      clearDebounce();
      flushOnExit();
    };
  }, [workId, episodeId, clearDebounce, flushOnExit]);

  // Flush on tab close / browser refresh
  useEffect(() => {
    const handleBeforeUnload = () => {
      flushOnExit();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [flushOnExit]);

  const resetVersion = useCallback((newVersion: number) => {
    clearDebounce();
    setCurrentVersion(newVersion);
    versionRef.current = newVersion;
    setSaveState("idle");
  }, [clearDebounce]);

  return {
    saveState,
    lastSavedAt,
    currentVersion,
    triggerManualSave,
    triggerSaveOnly,
    retrySave,
    resetVersion,
  };
}
