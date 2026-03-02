"use client";

import { useState, useMemo, useCallback, useRef } from "react";
import type { CodexCategory, CodexEntry, CodexStatus } from "@/core/types/codex";
import type { WorldSortKey } from "@/features/codex/ui/components/world-entry-list";
import { searchCodexEntriesAction } from "@/features/codex/actions";

type StatusFilterValue = CodexStatus | "all";
type WorldFilterValue = Exclude<CodexCategory, "character"> | "all";

interface EpRange {
  from: number | null;
  to: number | null;
}

const SERVER_SEARCH_MIN_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 200;

interface UseCodexFiltersReturn {
  search: string;
  setSearch: (value: string) => void;
  searching: boolean;
  statusFilter: StatusFilterValue;
  setStatusFilter: (value: StatusFilterValue) => void;
  worldFilter: WorldFilterValue;
  setWorldFilter: (value: WorldFilterValue) => void;
  worldSort: WorldSortKey;
  setWorldSort: (value: WorldSortKey) => void;
  epFrom: string;
  setEpFrom: (value: string) => void;
  epTo: string;
  setEpTo: (value: string) => void;
  epRange: EpRange;
  filteredCharacters: CodexEntry[];
  filteredWorldEntries: CodexEntry[];
}

function matchesSearch(entry: CodexEntry, query: string): boolean {
  const lower = query.toLowerCase();
  if (entry.name.toLowerCase().includes(lower)) return true;
  if (entry.description?.toLowerCase().includes(lower)) return true;
  // Also search attribute values
  for (const val of Object.values(entry.attributes)) {
    if (typeof val === "string" && val.toLowerCase().includes(lower)) return true;
    if (Array.isArray(val) && val.some((v) => typeof v === "string" && v.toLowerCase().includes(lower))) return true;
  }
  return false;
}

function matchesStatus(entry: CodexEntry, filter: StatusFilterValue): boolean {
  if (filter === "all") return true;
  return entry.status === filter;
}

export function useCodexFilters(
  entries: CodexEntry[],
  workId: string,
): UseCodexFiltersReturn {
  const [search, setSearchRaw] = useState("");
  const [searching, setSearching] = useState(false);
  const [serverResults, setServerResults] = useState<CodexEntry[] | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("all");
  const [worldFilter, setWorldFilter] = useState<WorldFilterValue>("all");
  const [worldSort, setWorldSort] = useState<WorldSortKey>("updated");
  const [epFrom, setEpFrom] = useState("");
  const [epTo, setEpTo] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  const setSearch = useCallback(
    (value: string) => {
      setSearchRaw(value);
      // Clear stale server results immediately so client filter takes over
      setServerResults(null);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      const trimmed = value.trim();
      if (trimmed.length < SERVER_SEARCH_MIN_LENGTH) {
        setSearching(false);
        return;
      }

      setSearching(true);
      const currentRequestId = ++requestIdRef.current;

      debounceRef.current = setTimeout(async () => {
        const result = await searchCodexEntriesAction({
          workId,
          query: trimmed,
          status: statusFilter === "all" ? undefined : statusFilter,
        });

        if (requestIdRef.current !== currentRequestId) return;

        if (result.success) {
          setServerResults(result.data.entries);
        }
        setSearching(false);
      }, SEARCH_DEBOUNCE_MS);
    },
    [workId, statusFilter],
  );

  const epRange: EpRange = useMemo(
    () => ({
      from: epFrom ? parseInt(epFrom, 10) : null,
      to: epTo ? parseInt(epTo, 10) : null,
    }),
    [epFrom, epTo],
  );

  // Always client-filter first (instant), server results replace when ready
  const baseEntries = useMemo(() => {
    if (serverResults !== null) return serverResults;

    const trimmed = search.trim();
    if (!trimmed) return entries;

    return entries.filter((e) => matchesSearch(e, trimmed));
  }, [entries, search, serverResults]);

  const applyStatusFilter = useCallback(
    (entry: CodexEntry): boolean => {
      if (serverResults !== null) return true;
      return matchesStatus(entry, statusFilter);
    },
    [statusFilter, serverResults],
  );

  const filteredCharacters = useMemo(
    () => baseEntries.filter((e) => e.category === "character" && applyStatusFilter(e)),
    [baseEntries, applyStatusFilter],
  );

  const filteredWorldEntries = useMemo(
    () => baseEntries.filter((e) => e.category !== "character" && applyStatusFilter(e)),
    [baseEntries, applyStatusFilter],
  );

  return {
    search,
    setSearch,
    searching,
    statusFilter,
    setStatusFilter,
    worldFilter,
    setWorldFilter,
    worldSort,
    setWorldSort,
    epFrom,
    setEpFrom,
    epTo,
    setEpTo,
    epRange,
    filteredCharacters,
    filteredWorldEntries,
  };
}
