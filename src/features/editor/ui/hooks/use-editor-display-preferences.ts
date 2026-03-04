import { useCallback, useEffect, useRef, useState } from "react";
import {
  EDITOR_FONTS,
  EDITOR_FONT_SIZES,
  DEFAULT_DOCUMENT_SETTINGS,
  DEFAULT_CHAR_TARGET,
} from "@/features/editor/types";
import type { EditorDocumentSettings } from "@/features/editor/types";
import { logger } from "@/core/utils/logger";

/**
 * Applies persisted preference payload values to editor preference state setters.
 */
function applyStoredPrefs(
  prefs: Record<string, unknown>,
  setFont: (id: string) => void,
  setSize: (size: number) => void,
  setSettings: (fn: (prev: EditorDocumentSettings) => EditorDocumentSettings) => void,
) {
  if (
    typeof prefs.fontId === "string"
    && EDITOR_FONTS.some((font) => font.id === prefs.fontId)
  ) {
    setFont(prefs.fontId);
  }

  if (
    typeof prefs.fontSize === "number"
    && EDITOR_FONT_SIZES.some((fontSize) => fontSize === prefs.fontSize)
  ) {
    setSize(prefs.fontSize);
  }

  if (prefs.documentSettings && typeof prefs.documentSettings === "object") {
    setSettings((prev) => ({ ...prev, ...(prefs.documentSettings as Partial<EditorDocumentSettings>) }));
  }
}

/**
 * Reads persisted character target from localStorage when available.
 */
function readStoredTargetChars(): number {
  if (typeof window === "undefined") {
    return DEFAULT_CHAR_TARGET;
  }

  const stored = localStorage.getItem("revis:charTarget");
  if (!stored) {
    return DEFAULT_CHAR_TARGET;
  }

  const parsed = parseInt(stored, 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return DEFAULT_CHAR_TARGET;
  }

  return parsed;
}

const DEFAULT_FONT_ID = EDITOR_FONTS[0]?.id ?? "noto-sans";
const DEFAULT_FONT_SIZE = EDITOR_FONT_SIZES.find((size) => size === 16) ?? EDITOR_FONT_SIZES[0] ?? 16;

/**
 * Owns editor display preferences persisted in localStorage.
 */
export function useEditorDisplayPreferences() {
  const [fontId, setFontId] = useState(DEFAULT_FONT_ID);
  const [fontSize, setFontSize] = useState<number>(DEFAULT_FONT_SIZE);
  const [documentSettings, setDocumentSettings] = useState<EditorDocumentSettings>(
    DEFAULT_DOCUMENT_SETTINGS,
  );

  // Load saved formatting preferences after hydration.
  useEffect(() => {
    const raw = localStorage.getItem("revis:editorPrefs");
    if (!raw) return;

    try {
      const prefs = JSON.parse(raw) as Record<string, unknown>;
      applyStoredPrefs(prefs, setFontId, setFontSize, setDocumentSettings);
    } catch (error: unknown) {
      logger.warn("editor.load_prefs_failed", undefined, error);
    }
  }, []);

  const persistPrefs = useCallback(
    (nextFontId: string, nextFontSize: number, nextSettings: EditorDocumentSettings) => {
      localStorage.setItem(
        "revis:editorPrefs",
        JSON.stringify({ fontId: nextFontId, fontSize: nextFontSize, documentSettings: nextSettings }),
      );
    },
    [],
  );

  const prefsRef = useRef({
    fontId,
    fontSize,
    documentSettings,
  });

  useEffect(() => {
    prefsRef.current = {
      fontId,
      fontSize,
      documentSettings,
    };
  }, [fontId, fontSize, documentSettings]);

  const handleFontChange = useCallback(
    (id: string) => {
      const nextPrefs = {
        ...prefsRef.current,
        fontId: id,
      };
      prefsRef.current = nextPrefs;
      setFontId(id);
      persistPrefs(nextPrefs.fontId, nextPrefs.fontSize, nextPrefs.documentSettings);
    },
    [persistPrefs],
  );

  const handleFontSizeChange = useCallback(
    (size: number) => {
      const nextPrefs = {
        ...prefsRef.current,
        fontSize: size,
      };
      prefsRef.current = nextPrefs;
      setFontSize(size);
      persistPrefs(nextPrefs.fontId, nextPrefs.fontSize, nextPrefs.documentSettings);
    },
    [persistPrefs],
  );

  const handleDocumentSettingsChange = useCallback(
    (settings: EditorDocumentSettings) => {
      const nextPrefs = {
        ...prefsRef.current,
        documentSettings: settings,
      };
      prefsRef.current = nextPrefs;
      setDocumentSettings(settings);
      persistPrefs(nextPrefs.fontId, nextPrefs.fontSize, nextPrefs.documentSettings);
    },
    [persistPrefs],
  );

  const [targetChars, setTargetChars] = useState(DEFAULT_CHAR_TARGET);

  // Hydrate persisted char target after mount to avoid SSR/client render divergence.
  useEffect(() => {
    const storedTargetChars = readStoredTargetChars();
    if (storedTargetChars === DEFAULT_CHAR_TARGET) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setTargetChars(storedTargetChars);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  const handleTargetChange = useCallback((target: number) => {
    setTargetChars(target);
    localStorage.setItem("revis:charTarget", String(target));
  }, []);

  const currentFont =
    EDITOR_FONTS.find((font) => font.id === fontId) ?? EDITOR_FONTS[0];

  return {
    fontId,
    fontSize,
    documentSettings,
    targetChars,
    currentFont,
    handleFontChange,
    handleFontSizeChange,
    handleDocumentSettingsChange,
    handleTargetChange,
  };
}
