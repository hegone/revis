"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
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
const SEARCH_DEBOUNCE_MS = 200;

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

export function useCodexFilters(
  entries: CodexEntry[],
  workId: string,
  entryLinks: CodexEntryLink[] = [],
): UseCodexFiltersReturn {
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
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const setSearch = useCallback(
    (value: string) => {
      void setSearchUrl(value || null);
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

        if (semanticResult?.success && semanticResult.data.entries.length > 0) {
          setServerResults(semanticResult.data.entries);
        } else if (keywordResult?.success) {
          setServerResults(keywordResult.data.entries);
        } else if (semanticResult?.success) {
          setServerResults([]);
        }
        setSearching(false);
      }, SEARCH_DEBOUNCE_MS);
    },
    [workId, statusFilter, setSearchUrl],
  );

  // Wrappers to clear default values from URL (cleaner URLs)
  const setStatusFilter = useCallback(
    (value: StatusFilterValue) => {
      void setStatusFilterUrl(value === "all" ? null : value);
    },
    [setStatusFilterUrl],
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
      if (entryLinks.length === 0) return serverResults;

      const byId = new Map(entries.map((entry) => [entry.id, entry] as const));
      const baseIds = new Set(serverResults.map((entry) => entry.id));
      const seenIds = new Set(baseIds);
      const expanded = [...serverResults];

      for (const link of entryLinks) {
        if (baseIds.has(link.fromEntryId)) {
          const next = byId.get(link.toEntryId);
          if (next && !seenIds.has(next.id)) {
            seenIds.add(next.id);
            expanded.push(next);
          }
          continue;
        }

        if (baseIds.has(link.toEntryId)) {
          const next = byId.get(link.fromEntryId);
          if (next && !seenIds.has(next.id)) {
            seenIds.add(next.id);
            expanded.push(next);
          }
        }
      }

      return expanded;
    }

    const trimmed = search.trim();
    if (!trimmed) return entries;

    return entries.filter((e) => matchesSearch(e, trimmed));
  }, [entries, search, serverResults, entryLinks]);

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
