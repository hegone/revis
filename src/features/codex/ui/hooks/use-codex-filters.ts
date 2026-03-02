"use client";

import { useState, useMemo, useCallback } from "react";
import type { CodexCategory, CodexEntry, CodexStatus } from "@/core/types/codex";
import type { WorldSortKey } from "@/features/codex/ui/components/world-entry-list";

type StatusFilterValue = CodexStatus | "all";
type WorldFilterValue = Exclude<CodexCategory, "character"> | "all";

interface EpRange {
  from: number | null;
  to: number | null;
}

interface UseCodexFiltersReturn {
  search: string;
  setSearch: (value: string) => void;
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
  return false;
}

function matchesStatus(entry: CodexEntry, filter: StatusFilterValue): boolean {
  if (filter === "all") return true;
  return entry.status === filter;
}

export function useCodexFilters(entries: CodexEntry[]): UseCodexFiltersReturn {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("all");
  const [worldFilter, setWorldFilter] = useState<WorldFilterValue>("all");
  const [worldSort, setWorldSort] = useState<WorldSortKey>("updated");
  const [epFrom, setEpFrom] = useState("");
  const [epTo, setEpTo] = useState("");

  const epRange: EpRange = useMemo(
    () => ({
      from: epFrom ? parseInt(epFrom, 10) : null,
      to: epTo ? parseInt(epTo, 10) : null,
    }),
    [epFrom, epTo],
  );

  const applyCommonFilters = useCallback(
    (entry: CodexEntry): boolean => {
      if (search && !matchesSearch(entry, search)) return false;
      if (!matchesStatus(entry, statusFilter)) return false;
      return true;
    },
    [search, statusFilter],
  );

  const filteredCharacters = useMemo(
    () => entries.filter((e) => e.category === "character" && applyCommonFilters(e)),
    [entries, applyCommonFilters],
  );

  const filteredWorldEntries = useMemo(
    () => entries.filter((e) => e.category !== "character" && applyCommonFilters(e)),
    [entries, applyCommonFilters],
  );

  return {
    search,
    setSearch,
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
