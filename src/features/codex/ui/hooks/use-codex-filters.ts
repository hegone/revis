"use client";

import { useState, useMemo, useCallback, useRef, useEffect, startTransition } from "react";
import {
  useQueryState,
  parseAsString,
  parseAsStringLiteral,
} from "nuqs";
import type { CodexCategory, CodexEntry, CodexEntryLink, CodexStatus } from "@/core/types/codex";
import { logger } from "@/core/utils/logger";
import type { WorldSortKey } from "@/features/codex/ui/components/world-entry-list";
import { searchCodexEntriesAction, semanticSearchCodexAction } from "@/features/codex/actions";

type StatusFilterValue = CodexStatus | "all";
type WorldFilterValue = Exclude<CodexCategory, "character"> | "all";

interface EpRange {
  from: number | null;
  to: number | null;
}

const SERVER_SEARCH_MIN_LENGTH = 2;

const STATUS_VALUES = ["all", "confirmed", "draft"] as const;
const WORLD_FILTER_VALUES = [
  "all",
  "place",
  "item",
  "skill",
  "organization",
  "event",
  "faction",
  "race",
  "rule",
  "timeline",
  "quest",
  "title",
] as const;
const CHARACTER_SORT_VALUES = ["updated", "episode", "name", "grade"] as const;
const WORLD_SORT_VALUES = ["updated", "episode", "name"] as const;
const TAB_VALUES = ["all", "characters", "world"] as const;
const VIEW_VALUES = ["grid", "list", "table"] as const;

export type CodexTabValue = (typeof TAB_VALUES)[number];
export type CodexViewMode = (typeof VIEW_VALUES)[number];
export type CharacterSortKey = (typeof CHARACTER_SORT_VALUES)[number];

interface UseCodexFiltersReturn {
  search: string;
  setSearch: (value: string) => void;
  submitSearch: (query: string) => Promise<void>;
  searching: boolean;
  statusFilter: StatusFilterValue;
  setStatusFilter: (value: StatusFilterValue) => void;
  tab: CodexTabValue;
  setTab: (value: CodexTabValue) => void;
  viewMode: CodexViewMode;
  setViewMode: (value: CodexViewMode) => void;
  worldFilter: WorldFilterValue;
  setWorldFilter: (value: WorldFilterValue) => void;
  worldSort: WorldSortKey;
  setWorldSort: (value: WorldSortKey) => void;
  characterSort: CharacterSortKey;
  setCharacterSort: (value: CharacterSortKey) => void;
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

function getServerSearchCacheKey(query: string, statusFilter: StatusFilterValue): string {
  return `${statusFilter}::${query}`;
}

export function useCodexFilters(
  entries: CodexEntry[],
  workId: string,
  entryLinks: CodexEntryLink[] = [],
): UseCodexFiltersReturn {
  const linkedEntryIdsByEntryId = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const link of entryLinks) {
      if (link.fromEntryId === link.toEntryId) continue;

      let fromSet = map.get(link.fromEntryId);
      if (!fromSet) {
        fromSet = new Set();
        map.set(link.fromEntryId, fromSet);
      }
      fromSet.add(link.toEntryId);

      let toSet = map.get(link.toEntryId);
      if (!toSet) {
        toSet = new Set();
        map.set(link.toEntryId, toSet);
      }
      toSet.add(link.fromEntryId);
    }

    const result = new Map<string, string[]>();
    for (const [entryId, ids] of map) {
      result.set(entryId, [...ids]);
    }
    return result;
  }, [entryLinks]);

  // URL-synced state via nuqs (shallow: true avoids RSC re-fetch)
  const [search, setSearchUrl] = useQueryState(
    "q",
    parseAsString.withDefault("").withOptions({ shallow: true, throttleMs: 0 }),
  );

  const [statusFilter, setStatusFilterUrl] = useQueryState(
    "status",
    parseAsStringLiteral(STATUS_VALUES).withDefault("all").withOptions({ shallow: true }),
  );

  const [worldFilter, setWorldFilterUrl] = useQueryState(
    "category",
    parseAsStringLiteral(WORLD_FILTER_VALUES).withDefault("all").withOptions({ shallow: true }),
  );

  const [worldSort, setWorldSortUrl] = useQueryState(
    "sort",
    parseAsStringLiteral(WORLD_SORT_VALUES).withDefault("updated").withOptions({ shallow: true }),
  );

  const [characterSort, setCharacterSortUrl] = useQueryState(
    "csort",
    parseAsStringLiteral(CHARACTER_SORT_VALUES).withDefault("updated").withOptions({ shallow: true }),
  );

  const [epFrom, setEpFromUrl] = useQueryState(
    "from",
    parseAsString.withDefault("").withOptions({ shallow: true }),
  );

  const [epTo, setEpToUrl] = useQueryState(
    "to",
    parseAsString.withDefault("").withOptions({ shallow: true }),
  );

  const [tab, setTabUrl] = useQueryState(
    "tab",
    parseAsStringLiteral(TAB_VALUES).withDefault("all").withOptions({ shallow: true }),
  );

  const [viewMode, setViewModeUrl] = useQueryState(
    "view",
    parseAsStringLiteral(VIEW_VALUES).withDefault("grid").withOptions({ shallow: true }),
  );

  // Ephemeral state (not in URL)
  const [searching, setSearching] = useState(false);
  const [serverResults, setServerResults] = useState<CodexEntry[] | null>(null);
  const requestIdRef = useRef(0);
  const processedSearchRef = useRef<string | null>(null);
  const serverResultsCacheRef = useRef<Map<string, CodexEntry[]>>(new Map());
  const lastStableBaseEntriesRef = useRef<CodexEntry[]>(entries);

  const setSearch = useCallback(
    (value: string) => {
      processedSearchRef.current = value.trim() || null;
      void setSearchUrl(value || null);
      setServerResults(null);
      requestIdRef.current += 1;
      setSearching(false);
    },
    [setSearchUrl],
  );

  const submitSearch = useCallback(
    async (query: string) => {
      const trimmed = query.trim();

      if (!trimmed) {
        processedSearchRef.current = null;
        void setSearchUrl(null);
        requestIdRef.current += 1;
        setServerResults(null);
        setSearching(false);
        return;
      }

      if (trimmed.length < SERVER_SEARCH_MIN_LENGTH) {
        processedSearchRef.current = trimmed;
        void setSearchUrl(trimmed);
        requestIdRef.current += 1;
        setServerResults(null);
        setSearching(false);
        return;
      }

      processedSearchRef.current = trimmed;
      setSearching(true);
      void setSearchUrl(trimmed);
      const currentRequestId = ++requestIdRef.current;
      const cacheKey = getServerSearchCacheKey(trimmed, statusFilter);

      let semanticResult: Awaited<ReturnType<typeof semanticSearchCodexAction>> | undefined;
      let keywordResult: Awaited<ReturnType<typeof searchCodexEntriesAction>> | undefined;
      try {
        semanticResult = await semanticSearchCodexAction({
          workId,
          query: trimmed,
          status: statusFilter === "all" ? undefined : statusFilter,
        });
      } catch (error) {
        logger.warn("codex_filters.semantic_search_failed", { workId, statusFilter }, error);
      }

      const shouldFallbackToKeyword =
        !semanticResult?.success ||
        (semanticResult.success && semanticResult.data.entries.length === 0);

      if (shouldFallbackToKeyword) {
        try {
          keywordResult = await searchCodexEntriesAction({
            workId,
            query: trimmed,
            status: statusFilter === "all" ? undefined : statusFilter,
          });
        } catch (error) {
          logger.warn("codex_filters.keyword_search_failed", { workId, statusFilter }, error);
        }
      }
      if (requestIdRef.current !== currentRequestId) return;

      let resolvedEntries: CodexEntry[] | null = null;
      if (semanticResult?.success && semanticResult.data.entries.length > 0) {
        resolvedEntries = semanticResult.data.entries;
      } else if (keywordResult?.success) {
        resolvedEntries = keywordResult.data.entries;
      } else if (semanticResult?.success) {
        resolvedEntries = [];
      }
      if (resolvedEntries !== null) {
        serverResultsCacheRef.current.set(cacheKey, resolvedEntries);
      }

      startTransition(() => {
        // Both semantic and keyword search failed => clear stale server results and fall back to local filtering.
        setServerResults(resolvedEntries);
        setSearching(false);
      });
    },
    [setSearchUrl, statusFilter, workId],
  );

  // Rehydrate submitted searches from URL on first load/back-forward so deep links (`?q=...`) show server-backed results.
  useEffect(() => {
    const trimmed = search.trim();
    if (!trimmed || trimmed.length < SERVER_SEARCH_MIN_LENGTH) {
      processedSearchRef.current = trimmed || null;
      return;
    }
    if (searching) return;
    if (processedSearchRef.current === trimmed) return;
    processedSearchRef.current = trimmed;

    const cachedEntries = serverResultsCacheRef.current.get(
      getServerSearchCacheKey(trimmed, statusFilter),
    );
    if (cachedEntries) {
      requestIdRef.current += 1;
      setSearching(false);
      setServerResults(cachedEntries);
      return;
    }
    void submitSearch(trimmed);
  }, [search, searching, statusFilter, submitSearch]);

  // Wrappers to clear default values from URL (cleaner URLs)
  const setStatusFilter = useCallback(
    (value: StatusFilterValue) => {
      if (value === statusFilter) return;
      void setStatusFilterUrl(value === "all" ? null : value);
      requestIdRef.current += 1;
      setSearching(false);
      // Server results are scoped by the status filter used at submit time; clear on status changes to avoid
      // mismatched result sets until the user explicitly re-submits the search.
      if (serverResults !== null) {
        setServerResults(null);
      }
    },
    [serverResults, setStatusFilterUrl, statusFilter],
  );

  const setWorldFilter = useCallback(
    (value: WorldFilterValue) => {
      void setWorldFilterUrl(value === "all" ? null : value);
    },
    [setWorldFilterUrl],
  );

  const setWorldSort = useCallback(
    (value: WorldSortKey) => {
      void setWorldSortUrl(value === "updated" ? null : value);
    },
    [setWorldSortUrl],
  );

  const setCharacterSort = useCallback(
    (value: CharacterSortKey) => {
      void setCharacterSortUrl(value === "updated" ? null : value);
    },
    [setCharacterSortUrl],
  );

  const setEpFrom = useCallback(
    (value: string) => {
      void setEpFromUrl(value || null);
    },
    [setEpFromUrl],
  );

  const setEpTo = useCallback(
    (value: string) => {
      void setEpToUrl(value || null);
    },
    [setEpToUrl],
  );

  const setTab = useCallback(
    (value: CodexTabValue) => {
      void setTabUrl(value === "all" ? null : value);
    },
    [setTabUrl],
  );

  // Restore saved view mode from localStorage on mount (when URL has no explicit ?view= param)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("view")) return;
    try {
      const saved = localStorage.getItem("codex-view-mode") as CodexViewMode | null;
      if (saved && (VIEW_VALUES as readonly string[]).includes(saved)) {
        void setViewModeUrl(saved === "grid" ? null : saved);
      }
    } catch (error) {
      logger.debug("codex_filters.view_mode_restore_failed", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only
  }, []);

  const setViewMode = useCallback(
    (value: CodexViewMode) => {
      void setViewModeUrl(value === "grid" ? null : value);
      try {
        localStorage.setItem("codex-view-mode", value);
      } catch (error) {
        logger.debug("codex_filters.view_mode_persist_failed", {
          message: error instanceof Error ? error.message : String(error),
        });
      }
    },
    [setViewModeUrl],
  );

  const epRange: EpRange = useMemo(
    () => ({
      from: epFrom ? parseInt(epFrom, 10) : null,
      to: epTo ? parseInt(epTo, 10) : null,
    }),
    [epFrom, epTo],
  );

  const baseEntries = useMemo(() => {
    if (serverResults !== null) {
      if (linkedEntryIdsByEntryId.size === 0) return serverResults;

      const byId = new Map(entries.map((entry) => [entry.id, entry] as const));
      const baseIds = new Set(serverResults.map((entry) => entry.id));
      const seenIds = new Set(baseIds);
      const expanded = [...serverResults];

      for (const baseId of baseIds) {
        const linkedIds = linkedEntryIdsByEntryId.get(baseId);
        if (!linkedIds) continue;
        for (const linkedId of linkedIds) {
          if (seenIds.has(linkedId)) continue;
          const next = byId.get(linkedId);
          if (!next) continue;
          seenIds.add(next.id);
          expanded.push(next);
        }
      }

      return expanded;
    }

    if (searching) return lastStableBaseEntriesRef.current;

    const trimmed = search.trim();
    if (!trimmed) return entries;

    return entries.filter((e) => matchesSearch(e, trimmed));
  }, [entries, search, searching, serverResults, linkedEntryIdsByEntryId]);

  useEffect(() => {
    if (!searching) {
      lastStableBaseEntriesRef.current = baseEntries;
    }
  }, [baseEntries, searching]);

  const applyStatusFilter = useCallback(
    (entry: CodexEntry): boolean => {
      return matchesStatus(entry, statusFilter);
    },
    [statusFilter],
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
    submitSearch,
    searching,
    statusFilter,
    setStatusFilter,
    tab,
    setTab,
    viewMode,
    setViewMode,
    worldFilter,
    setWorldFilter,
    worldSort,
    setWorldSort,
    characterSort,
    setCharacterSort,
    epFrom,
    setEpFrom,
    epTo,
    setEpTo,
    epRange,
    filteredCharacters,
    filteredWorldEntries,
  };
}
