"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import type { CodexEntry, CodexEntryLink } from "@/core/types/codex";
import { logger } from "@/core/utils/logger";
import {
  listCodexEntriesAction,
  listEntryLinksAction,
} from "@/features/codex/actions";
import { matchesSearch, toSearchTokens, stringifyRelationProperty, entityIdToColor } from "@/features/codex/ui/codex-utils";
import { getCategoryLabel } from "./category-icon";
import { CodexSearchResultCard } from "./codex-search-result-card";
import { CodexEntrySlidePanel } from "./codex-entry-slide-panel";
import { DetectedEntitiesList } from "./detected-entities-list";

interface CodexSidebarContentProps {
  workId: string;
  episodeText?: string;
}

/* ---------- Component ---------- */

export function CodexSidebarContent({ workId, episodeText: initialEpisodeText = "" }: CodexSidebarContentProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Track episode text locally so it updates on client-side episode switches
  const [episodeText, setEpisodeText] = useState(initialEpisodeText);

  useEffect(() => {
    function handleTextChanged(event: Event) {
      const text = (event as CustomEvent<{ text: string }>).detail?.text;
      if (typeof text === "string") setEpisodeText(text);
    }
    window.addEventListener("codex-episode-text-changed", handleTextChanged);
    return () => window.removeEventListener("codex-episode-text-changed", handleTextChanged);
  }, []);

  // Core data
  const [allEntries, setAllEntries] = useState<CodexEntry[]>([]);
  const [allLinks, setAllLinks] = useState<CodexEntryLink[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // UI state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  // Bidirectional link index
  const linkedEntryIdsByEntryId = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const link of allLinks) {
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
    return map;
  }, [allLinks]);

  // Relation candidates: for each link, both directions with searchable text + subtitle
  // Same pattern as codex-header.tsx dropdown
  const relationCandidates = useMemo(() => {
    const entryById = new Map(allEntries.map((e) => [e.id, e] as const));

    type Candidate = { targetId: string; relationText: string; subtitle: string };
    const candidates: Candidate[] = [];

    for (const link of allLinks) {
      const fromEntry = entryById.get(link.fromEntryId);
      const toEntry = entryById.get(link.toEntryId);
      if (!fromEntry || !toEntry) continue;

      const propertyParts = Object.entries(link.properties)
        .map(([key, value]) => stringifyRelationProperty(key, value))
        .filter((part): part is string => Boolean(part));

      const propertySearchText = propertyParts.join(" ").toLowerCase();

      const build = (targetId: string, otherName: string) => {
        const relationText = `${otherName} ${propertySearchText}`.trim().toLowerCase();
        const subtitle =
          propertyParts.length > 0 ? `${otherName} · ${propertyParts.join(", ")}` : otherName;
        candidates.push({ targetId, relationText, subtitle });
      };

      // Bidirectional: toEntry ← fromEntry, fromEntry ← toEntry
      build(toEntry.id, fromEntry.name);
      build(fromEntry.id, toEntry.name);
    }

    return candidates;
  }, [allEntries, allLinks]);

  // Filtered entries + relation context (all instant, client-side)
  const { filteredEntries, relationContextMap } = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return { filteredEntries: allEntries, relationContextMap: new Map<string, string>() };

    const tokens = toSearchTokens(q);
    const contexts = new Map<string, string>();

    // Step 1: direct matches (name, description, attributes)
    const directMatchIds = new Set<string>();
    for (const entry of allEntries) {
      if (matchesSearch(entry, q)) {
        directMatchIds.add(entry.id);
      }
    }

    // Step 2: relation matches — entries found via link text/properties
    //   e.g. searching "두목" matches 홍길동 via link property { role: "두목" }
    //   subtitle = "활빈당 · 직책: 두목"
    const relationMatchIds = new Set<string>();
    for (const candidate of relationCandidates) {
      if (directMatchIds.has(candidate.targetId)) continue;
      if (!tokens.every((token) => candidate.relationText.includes(token))) continue;
      relationMatchIds.add(candidate.targetId);
      if (!contexts.has(candidate.targetId)) {
        contexts.set(candidate.targetId, candidate.subtitle);
      }
    }

    // Step 3: link expansion — for each direct match, include linked entries
    const entryById = new Map(allEntries.map((e) => [e.id, e] as const));
    const candidatesByTargetId = new Map<string, typeof relationCandidates>();
    for (const c of relationCandidates) {
      let list = candidatesByTargetId.get(c.targetId);
      if (!list) {
        list = [];
        candidatesByTargetId.set(c.targetId, list);
      }
      list.push(c);
    }

    const expandedIds = new Set<string>();
    for (const matchedId of directMatchIds) {
      const linkedIds = linkedEntryIdsByEntryId.get(matchedId);
      if (!linkedIds) continue;
      const matchedName = entryById.get(matchedId)?.name ?? "";

      for (const linkedId of linkedIds) {
        if (directMatchIds.has(linkedId) || relationMatchIds.has(linkedId)) continue;
        expandedIds.add(linkedId);

        if (!contexts.has(linkedId)) {
          const subtitle = candidatesByTargetId.get(linkedId)
            ?.find((c) => c.relationText.includes(matchedName.toLowerCase()))
            ?.subtitle;
          contexts.set(linkedId, subtitle ?? matchedName);
        }
      }
    }

    // Build ordered result: direct → relation → expanded
    const direct: CodexEntry[] = [];
    const relation: CodexEntry[] = [];
    const expanded: CodexEntry[] = [];

    for (const entry of allEntries) {
      if (directMatchIds.has(entry.id)) direct.push(entry);
      else if (relationMatchIds.has(entry.id)) relation.push(entry);
      else if (expandedIds.has(entry.id)) expanded.push(entry);
    }

    return {
      filteredEntries: [...direct, ...relation, ...expanded],
      relationContextMap: contexts,
    };
  }, [allEntries, searchQuery, linkedEntryIdsByEntryId, relationCandidates]);

  // Derived: selected entry from cache
  const selectedEntry = useMemo(
    () => (selectedEntryId ? allEntries.find((e) => e.id === selectedEntryId) ?? null : null),
    [selectedEntryId, allEntries],
  );

  // Derived: panel links filtered from allLinks
  const panelLinks = useMemo(
    () =>
      selectedEntryId
        ? allLinks.filter(
            (l) => l.fromEntryId === selectedEntryId || l.toEntryId === selectedEntryId,
          )
        : null,
    [selectedEntryId, allLinks],
  );

  // Entries lookup map for relation display in panel
  const entriesMap = useMemo(
    () => new Map(allEntries.map((e) => [e.id, { name: e.name, category: e.category }])),
    [allEntries],
  );

  // Link count per entry
  const linkCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const link of allLinks) {
      counts.set(link.fromEntryId, (counts.get(link.fromEntryId) ?? 0) + 1);
      counts.set(link.toEntryId, (counts.get(link.toEntryId) ?? 0) + 1);
    }
    return counts;
  }, [allLinks]);

  // Membership summary per character (belongs_to → organization name)
  const membershipSummaryMap = useMemo(() => {
    const summaries = new Map<string, string>();
    for (const link of allLinks) {
      if (link.presetKey !== "belongs_to") continue;
      const fromStub = entriesMap.get(link.fromEntryId);
      if (!fromStub || fromStub.category !== "character") continue;
      const toStub = entriesMap.get(link.toEntryId);
      if (!toStub) continue;

      const role = typeof link.properties.role === "string" ? link.properties.role.trim() : "";
      summaries.set(link.fromEntryId, role ? `${toStub.name} (${role})` : toStub.name);
    }
    return summaries;
  }, [allLinks, entriesMap]);

  // ⌘K focus listener
  useEffect(() => {
    function handleFocus() {
      searchInputRef.current?.focus();
    }
    window.addEventListener("codex-search-focus", handleFocus);
    return () => window.removeEventListener("codex-search-focus", handleFocus);
  }, []);

  // Listen for codex-search-text from floating selection bar
  useEffect(() => {
    function handleSearchText(event: Event) {
      const text = (event as CustomEvent<{ text: string }>).detail?.text;
      if (text) {
        setSearchQuery(text);
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("codex-search-text", handleSearchText);
    return () => window.removeEventListener("codex-search-text", handleSearchText);
  }, []);

  // Shared fetch logic — used by initial load and manual refresh
  const fetchEntriesAndLinks = useCallback(async (signal?: { cancelled: boolean }) => {
    const [entriesSettled, linksSettled] = await Promise.allSettled([
      listCodexEntriesAction({ workId }),
      listEntryLinksAction({ workId }),
    ]);
    if (signal?.cancelled) return;

    if (entriesSettled.status === "fulfilled") {
      const entriesResult = entriesSettled.value;
      if (entriesResult.success) {
        const loadedEntries = entriesResult.data.entries;
        setAllEntries(loadedEntries);

        // Broadcast entities to editor highlight plugin (include hex color)
        window.dispatchEvent(
          new CustomEvent("codex-entities-loaded", {
            detail: {
              entities: loadedEntries.map((e) => ({
                id: e.id,
                name: e.name,
                color: entityIdToColor(e.id),
                label: getCategoryLabel(e.category),
              })),
            },
          }),
        );
      } else {
        logger.error("codex_sidebar.load.entries_failed", {
          workId,
          errorCode: entriesResult.error.code,
        });
      }
    } else {
      logger.error("codex_sidebar.load.entries_transport_error", { workId }, entriesSettled.reason);
    }

    if (linksSettled.status === "fulfilled") {
      const linksResult = linksSettled.value;
      if (linksResult.success) {
        setAllLinks(linksResult.data.links);
      } else {
        logger.warn("codex_sidebar.load.links_failed", {
          workId,
          errorCode: linksResult.error.code,
        });
      }
    } else {
      logger.warn("codex_sidebar.load.links_transport_error", { workId }, linksSettled.reason);
    }
  }, [workId]);

  // Initial load
  useEffect(() => {
    const signal = { cancelled: false };
    fetchEntriesAndLinks(signal)
      .catch((error) => {
        if (!signal.cancelled) {
          logger.error("codex_sidebar.initial_load.unexpected_error", { workId }, error);
        }
      })
      .finally(() => {
        if (!signal.cancelled) setIsInitialLoading(false);
      });
    return () => { signal.cancelled = true; };
  }, [fetchEntriesAndLinks, workId]);

  // Manual refresh
  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await fetchEntriesAndLinks();
    } catch (error) {
      logger.error("codex_sidebar.refresh.unexpected_error", { workId }, error);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchEntriesAndLinks, isRefreshing, workId]);

  const openEntry = useCallback((entryId: string) => {
    setSelectedEntryId(entryId);
  }, []);

  // Listen for codex-open-entry from editor entity clicks
  useEffect(() => {
    function handleOpenEntry(event: Event) {
      const entryId = (event as CustomEvent<{ entryId: string }>).detail?.entryId;
      if (entryId) openEntry(entryId);
    }
    window.addEventListener("codex-open-entry", handleOpenEntry);
    return () => window.removeEventListener("codex-open-entry", handleOpenEntry);
  }, [openEntry]);

  // Optimistic update: immediately add new entry to sidebar + re-broadcast highlights
  useEffect(() => {
    function handleEntryCreated(event: Event) {
      const entry = (event as CustomEvent<{ entry: CodexEntry }>).detail?.entry;
      if (!entry) return;

      // Optimistic: prepend to allEntries (skip if already present)
      let didUpdate = false;
      let updatedEntries: CodexEntry[] = [];
      setAllEntries((prev) => {
        if (prev.some((e) => e.id === entry.id)) return prev;
        const next = [entry, ...prev];
        didUpdate = true;
        updatedEntries = next;
        return next;
      });

      // Re-broadcast entities so editor highlights include the new entry
      // (side effect kept outside the functional updater to stay pure)
      if (didUpdate) {
        window.dispatchEvent(
          new CustomEvent("codex-entities-loaded", {
            detail: {
              entities: updatedEntries.map((e) => ({
                id: e.id,
                name: e.name,
                color: entityIdToColor(e.id),
                label: getCategoryLabel(e.category),
              })),
            },
          }),
        );
      }

      // Background sync to get full server state (including links)
      fetchEntriesAndLinks().catch((syncError) => {
        logger.warn("codex_sidebar.entry_created.sync_failed", { workId }, syncError);
      });
    }

    window.addEventListener("codex-entry-created", handleEntryCreated);
    return () => window.removeEventListener("codex-entry-created", handleEntryCreated);
  }, [fetchEntriesAndLinks, workId]);

  const closePanel = useCallback(() => {
    setSelectedEntryId(null);
  }, []);

  // Keyboard: Escape closes panel or clears search
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      if (selectedEntryId) {
        event.stopPropagation();
        closePanel();
      } else if (searchQuery.length > 0) {
        event.stopPropagation();
        setSearchQuery("");
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedEntryId, searchQuery, closePanel]);

  return (
    <div className="relative flex h-full flex-col">
      {/* Search input + refresh */}
      <div className="shrink-0 px-3 pb-2 pt-1">
        <div className="flex items-center gap-1.5">
          <div
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-2.5 py-1.5"
            style={{ borderColor: "var(--border-light)", background: "var(--surface)" }}
          >
            <Search size={15} className="shrink-0 text-ink-muted" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="설정 검색..."
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="shrink-0 rounded p-0.5 text-ink-muted transition-colors hover:text-ink"
              >
                <X size={14} />
              </button>
            ) : (
              <kbd className="hidden shrink-0 rounded border px-1 py-0.5 font-mono text-[10px] text-ink-muted sm:inline-block" style={{ borderColor: "var(--border-light)" }}>
                ⌘K
              </kbd>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing || isInitialLoading}
            className="shrink-0 rounded-lg border p-1.5 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink disabled:opacity-40"
            style={{ borderColor: "var(--border-light)" }}
            title="설정 새로고침"
          >
            <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Result list */}
      <div className="flex-1 overflow-y-auto px-3">
        {isInitialLoading ? (
          <div className="flex items-center justify-center py-10">
            <div
              className="h-6 w-6 animate-spin rounded-full border-2 border-t-transparent"
              style={{ borderColor: "var(--border-light)", borderTopColor: "var(--coral)" }}
            />
          </div>
        ) : filteredEntries.length === 0 ? (
          <EmptyState hasQuery={searchQuery.trim().length > 0} />
        ) : (
          <div className="flex flex-col gap-1.5 pb-2">
            {/* Detected entities in this episode (shown when no search query) */}
            {!searchQuery.trim() && episodeText && (
              <DetectedEntitiesList
                entries={allEntries}
                episodeText={episodeText}
                onEntryClick={openEntry}
              />
            )}
            {filteredEntries.map((entry) => (
              <CodexSearchResultCard
                key={entry.id}
                entry={entry}
                linkCount={linkCountMap.get(entry.id) ?? 0}
                membershipSummary={membershipSummaryMap.get(entry.id)}
                relationContext={relationContextMap.get(entry.id)}
                onClick={openEntry}
              />
            ))}
          </div>
        )}
      </div>

      {/* Slide-up panel */}
      {selectedEntryId && (
        <CodexEntrySlidePanel
          entry={selectedEntry}
          links={panelLinks}
          entriesMap={entriesMap}
          isLoading={!selectedEntry}
          onClose={closePanel}
          onEntryClick={openEntry}
        />
      )}
    </div>
  );
}

function EmptyState({ hasQuery }: { hasQuery: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1.5 py-10 text-center">
      <p className="text-sm text-ink-muted">
        {hasQuery ? "검색 결과가 없습니다" : "등록된 설정이 없습니다"}
      </p>
      {!hasQuery && (
        <p className="text-xs text-ink-muted">
          코덱스에서 등장인물, 아이템 등을 등록해보세요
        </p>
      )}
    </div>
  );
}
