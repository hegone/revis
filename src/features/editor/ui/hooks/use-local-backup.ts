"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { JSONContent } from "@tiptap/react";
import { z } from "zod";
import { LOCAL_BACKUP_INTERVAL_MS } from "@/features/editor/types";
import { logger } from "@/core/utils/logger";

const BACKUP_TTL_MS = 24 * 60 * 60 * 1000;

const backupEntrySchema = z.object({
  contentJson: z.unknown(),
  contentText: z.string(),
  savedAt: z.string(),
  version: z.number(),
});

type BackupEntry = Omit<z.infer<typeof backupEntrySchema>, "contentJson"> & {
  contentJson: JSONContent;
};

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

    const raw: unknown = JSON.parse(stored);
    const result = backupEntrySchema.safeParse(raw);
    if (!result.success) {
      localStorage.removeItem(key);
      return null;
    }
    const parsed = result.data as BackupEntry;
    if (!parsed.savedAt) {
      localStorage.removeItem(key);
      return null;
    }

    const savedAtTimestamp = new Date(parsed.savedAt).getTime();
    if (Number.isNaN(savedAtTimestamp)) {
      localStorage.removeItem(key);
      return null;
    }

    if (Date.now() - savedAtTimestamp > BACKUP_TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }

    return parsed;
  } catch (error: unknown) {
    logger.warn("local_backup.read_failed", { key }, error);
    localStorage.removeItem(key);
    return null;
  }
}

/**
 * SECURITY NOTE — Accepted Risk (2026-03-01)
 *
 * This hook stores manuscript content in plaintext localStorage for crash
 * recovery. This content is accessible to:
 * - XSS payloads
 * - Browser extensions with storage permissions
 * - Local device access
 *
 * Full encryption is not feasible because social-login users do not have a
 * user-managed local encryption key. A client-side key would be exposed under
 * the same threat model.
 *
 * Mitigations:
 * - 24-hour TTL on backup entries
 * - Backup cleared on successful server save
 * - CSP source restrictions in proxy.ts to reduce third-party script execution surface
 *
 * CSP limitation:
 * - Current `script-src` keeps `'unsafe-inline'` for framework compatibility, so
 *   CSP is defense-in-depth but not a complete inline-script XSS mitigation.
 *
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

  // Rehydrate backup state when the episode (storageKey) changes so the
  // correct backup prompt is shown after episode-to-episode navigation.
  // Uses the React "adjusting state when props change" pattern (setState
  // during render) to avoid stale backup data from a previous episode.
  const [prevStorageKey, setPrevStorageKey] = useState(storageKey);
  if (prevStorageKey !== storageKey) {
    setPrevStorageKey(storageKey);
    setBackupEntry(readBackupFromStorage(storageKey));
  }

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
      } catch (error: unknown) {
        logger.warn("local_backup.write_failed", { storageKey }, error);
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
