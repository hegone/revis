"use client";

import { useState, useCallback, useMemo } from "react";
import type { CodexEntry } from "@/core/types/codex";
import { arrayMove } from "@dnd-kit/sortable";

function getStorageKey(workId: string, section?: string): string {
  return section ? `codex-sort-order:${workId}:${section}` : `codex-sort-order:${workId}`;
}

function loadOrder(workId: string, section?: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getStorageKey(workId, section));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((v) => typeof v === "string")) {
      return parsed as string[];
    }
  } catch {
    // Corrupted data — ignore
  }
  return [];
}

function saveOrder(key: string, order: string[]): void {
  try {
    localStorage.setItem(`codex-sort-order:${key}`, JSON.stringify(order));
  } catch {
    // Storage full or unavailable — ignore
  }
}

function reconcileOrder(savedOrder: string[], entries: CodexEntry[]): string[] {
  const entryIds = new Set(entries.map((e) => e.id));
  const validSaved = savedOrder.filter((id) => entryIds.has(id));
  const validSavedSet = new Set(validSaved);
  const newIds = entries.filter((e) => !validSavedSet.has(e.id)).map((e) => e.id);
  return [...newIds, ...validSaved];
}

function applyOrder(order: string[], entries: CodexEntry[]): CodexEntry[] {
  const entryMap = new Map(entries.map((e) => [e.id, e]));
  const ordered: CodexEntry[] = [];
  for (const id of order) {
    const entry = entryMap.get(id);
    if (entry) ordered.push(entry);
  }
  return ordered;
}

interface UseEntrySortOrderReturn {
  orderedEntries: CodexEntry[];
  handleReorder: (activeId: string, overId: string) => void;
  /** True when user has set a custom drag order */
  hasCustomOrder: boolean;
  /** Clear custom order — call when user triggers a sort action */
  clearCustomOrder: () => void;
}

export function useEntrySortOrder(
  workId: string,
  entries: CodexEntry[],
  /** Unique section key to keep orders independent (e.g., "characters", "world", "table") */
  section?: string,
): UseEntrySortOrderReturn {
  const storageKey = section ? `${workId}:${section}` : workId;
  const [manualOrder, setManualOrder] = useState<string[]>(() => loadOrder(workId, section));

  // Derive the final order by reconciling manual order with current entries
  const reconciledOrder = useMemo(
    () => reconcileOrder(manualOrder, entries),
    [manualOrder, entries],
  );

  const orderedEntries = useMemo(
    () => applyOrder(reconciledOrder, entries),
    [reconciledOrder, entries],
  );

  const handleReorder = useCallback(
    (activeId: string, overId: string) => {
      setManualOrder((prev) => {
        const reconciled = reconcileOrder(prev, entries);
        const oldIndex = reconciled.indexOf(activeId);
        const newIndex = reconciled.indexOf(overId);
        if (oldIndex === -1 || newIndex === -1) return prev;

        const next = arrayMove(reconciled, oldIndex, newIndex);
        saveOrder(storageKey, next);
        return next;
      });
    },
    [storageKey, entries],
  );

  const hasCustomOrder = manualOrder.length > 0;

  const clearCustomOrder = useCallback(() => {
    setManualOrder([]);
    try {
      localStorage.removeItem(getStorageKey(workId, section));
    } catch {
      // ignore
    }
  }, [workId, section]);

  return { orderedEntries, handleReorder, hasCustomOrder, clearCustomOrder };
}
