"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import type { EditorSaveState } from "@/features/editor/types";
import { AUTOSAVE_DEBOUNCE_MS } from "@/features/editor/types";

interface AutosavePayload {
  contentJson: unknown;
  contentText: string;
  writingTimeDeltaSeconds: number;
  clientVersion: number;
}

interface AutosaveSuccessResult {
  success: true;
  data: { savedAt: string; version: number };
}

interface AutosaveErrorResult {
  success: false;
  error: { code: string; message: string };
}

type AutosaveResult = AutosaveSuccessResult | AutosaveErrorResult;

interface UseAutosaveOptions {
  editor: Editor | null;
  workId: string;
  episodeId: string;
  initialVersion: number;
  autosaveFn: (payload: AutosavePayload) => Promise<AutosaveResult>;
  createSnapshotFn?: (trigger: "manual" | "analysis") => Promise<unknown>;
  consumeTimerDelta?: () => number;
  onSaveSuccess?: (savedAt: string, version: number) => void;
  onSaveError?: (code: string, message: string) => void;
}

interface UseAutosaveReturn {
  saveState: EditorSaveState;
  lastSavedAt: Date | null;
  currentVersion: number;
  triggerManualSave: () => void;
  retrySave: () => void;
}

export function useAutosave({
  editor,
  workId,
  episodeId,
  initialVersion,
  autosaveFn,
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

  // Keep latest references to avoid stale closures (updated in effects per React 19 rules)
  const autosaveFnRef = useRef(autosaveFn);
  const createSnapshotFnRef = useRef(createSnapshotFn);
  const consumeTimerDeltaRef = useRef(consumeTimerDelta);
  const onSaveSuccessRef = useRef(onSaveSuccess);
  const onSaveErrorRef = useRef(onSaveError);
  const editorRef = useRef(editor);
  const versionRef = useRef(currentVersion);

  useEffect(() => {
    autosaveFnRef.current = autosaveFn;
    createSnapshotFnRef.current = createSnapshotFn;
    consumeTimerDeltaRef.current = consumeTimerDelta;
    onSaveSuccessRef.current = onSaveSuccess;
    onSaveErrorRef.current = onSaveError;
    editorRef.current = editor;
    versionRef.current = currentVersion;
  });

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const executeSave = useCallback(async () => {
    const currentEditor = editorRef.current;
    if (!currentEditor || isSavingRef.current) return;

    isSavingRef.current = true;
    setSaveState("saving");

    const contentJson = currentEditor.getJSON();
    const contentText = currentEditor.getText();
    const writingTimeDeltaSeconds = consumeTimerDeltaRef.current?.() ?? 0;

    const saveResult = await autosaveFnRef.current({
      contentJson,
      contentText,
      writingTimeDeltaSeconds,
      clientVersion: versionRef.current,
    });

    isSavingRef.current = false;

    if (saveResult.success) {
      const savedAt = saveResult.data.savedAt;
      const nextVersion = saveResult.data.version;
      setCurrentVersion(nextVersion);
      versionRef.current = nextVersion;
      setLastSavedAt(new Date(savedAt));
      setSaveState("saved");
      onSaveSuccessRef.current?.(savedAt, nextVersion);
    } else {
      setSaveState("error");
      onSaveErrorRef.current?.(saveResult.error.code, saveResult.error.message);
    }
  }, []);

  const startDebounce = useCallback(() => {
    clearDebounce();
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void executeSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [clearDebounce, executeSave]);

  const triggerManualSave = useCallback(() => {
    clearDebounce();

    const currentEditor = editorRef.current;
    if (!currentEditor || isSavingRef.current) return;

    isSavingRef.current = true;
    setSaveState("saving");

    const contentJson = currentEditor.getJSON();
    const contentText = currentEditor.getText();
    const writingTimeDeltaSeconds = consumeTimerDeltaRef.current?.() ?? 0;

    void autosaveFnRef
      .current({
        contentJson,
        contentText,
        writingTimeDeltaSeconds,
        clientVersion: versionRef.current,
      })
      .then(async (saveResult) => {
        isSavingRef.current = false;

        if (saveResult.success) {
          const savedAt = saveResult.data.savedAt;
          const nextVersion = saveResult.data.version;
          setCurrentVersion(nextVersion);
          versionRef.current = nextVersion;
          setLastSavedAt(new Date(savedAt));
          setSaveState("saved");
          onSaveSuccessRef.current?.(savedAt, nextVersion);

          // Manual save also creates a version snapshot
          await createSnapshotFnRef.current?.("manual");
        } else {
          setSaveState("error");
          onSaveErrorRef.current?.(
            saveResult.error.code,
            saveResult.error.message,
          );
        }
      });
  }, [clearDebounce]);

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

  // Cleanup debounce timer on unmount or when workId/episodeId changes
  useEffect(() => {
    return () => {
      clearDebounce();
    };
  }, [workId, episodeId, clearDebounce]);

  return {
    saveState,
    lastSavedAt,
    currentVersion,
    triggerManualSave,
    retrySave,
  };
}
