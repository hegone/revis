"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/react";
import { LOCAL_BACKUP_INTERVAL_MS } from "@/features/editor/types";

interface BackupEntry {
  contentJson: JSONContent;
  contentText: string;
  savedAt: string;
  version: number;
}

interface UseLocalBackupOptions {
  episodeId: string;
  enabled: boolean;
  getContent: () => { contentJson: JSONContent; contentText: string } | null;
  currentVersion: number;
}

interface UseLocalBackupReturn {
  hasBackup: boolean;
  backupEntry: BackupEntry | null;
  restoreBackup: () => BackupEntry | null;
  clearBackup: () => void;
}

function buildKey(episodeId: string): string {
  return `revis:editor:backup:${episodeId}`;
}

/** Reads and validates a backup entry from localStorage, returns null on failure. */
function readBackupFromStorage(key: string): BackupEntry | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return null;

    const parsed = JSON.parse(stored) as BackupEntry;
    if (parsed.savedAt) return parsed;
    return null;
  } catch {
    // Corrupted entry — clean up
    localStorage.removeItem(key);
    return null;
  }
}

/**
 * Periodically saves editor content to localStorage for crash recovery.
 *
 * - Saves every 60s (LOCAL_BACKUP_INTERVAL_MS)
 * - On mount, checks for existing backup via lazy state init
 * - Disabled during initial load to avoid overwriting server state
 */
export function useLocalBackup({
  episodeId,
  enabled,
  getContent,
  currentVersion,
}: UseLocalBackupOptions): UseLocalBackupReturn {
  const storageKey = buildKey(episodeId);

  // Lazy initialization: read localStorage once on first render
  const [backupEntry, setBackupEntry] = useState<BackupEntry | null>(() =>
    readBackupFromStorage(storageKey),
  );
  const hasBackup = backupEntry !== null;

  // Keep refs for the interval callback to avoid stale closures
  const getContentRef = useRef(getContent);
  useEffect(() => {
    getContentRef.current = getContent;
  }, [getContent]);

  const currentVersionRef = useRef(currentVersion);
  useEffect(() => {
    currentVersionRef.current = currentVersion;
  }, [currentVersion]);

  // Periodic backup interval
  useEffect(() => {
    if (!enabled) return;

    const intervalId = setInterval(() => {
      const content = getContentRef.current();
      if (!content) return;

      const entry: BackupEntry = {
        contentJson: content.contentJson,
        contentText: content.contentText,
        savedAt: new Date().toISOString(),
        version: currentVersionRef.current,
      };

      try {
        localStorage.setItem(storageKey, JSON.stringify(entry));
      } catch {
        // localStorage full or unavailable — silently skip
      }
    }, LOCAL_BACKUP_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [enabled, storageKey]);

  const restoreBackup = useCallback((): BackupEntry | null => {
    const entry = readBackupFromStorage(storageKey);
    setBackupEntry(null);
    return entry;
  }, [storageKey]);

  const clearBackup = useCallback(() => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(storageKey);
    }
    setBackupEntry(null);
  }, [storageKey]);

  return { hasBackup, backupEntry, restoreBackup, clearBackup };
}
