"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import type { Episode } from "@/core/types/episode";
import { EDITOR_STATUS_DISPLAY } from "@/features/editor/types";

interface EpisodeSidebarProps {
  episodes: Episode[];
  activeEpisodeId: string;
  workId: string;
  isOpen: boolean;
  width?: number;
}

export function EpisodeSidebar({
  episodes,
  activeEpisodeId,
  workId,
  isOpen,
  width = 262,
}: EpisodeSidebarProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);

  // Debounced filter: waits 150ms after last keystroke so Korean IME
  // composition isn't interrupted by list re-renders.
  const handleSearchInput = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearchQuery(inputRef.current?.value ?? "");
    }, 150);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Sort episodes by episode number descending (newest first)
  const sortedEpisodes = useMemo(
    () => [...episodes].sort((a, b) => b.episodeNumber - a.episodeNumber),
    [episodes],
  );

  // Filter episodes by search query (title or episode number)
  const filteredEpisodes = useMemo(() => {
    if (!searchQuery.trim()) return sortedEpisodes;
    const query = searchQuery.trim().toLowerCase();
    return sortedEpisodes.filter((ep) => {
      const titleMatch = ep.title?.toLowerCase().includes(query) ?? false;
      const numberMatch = String(ep.episodeNumber).includes(query);
      return titleMatch || numberMatch;
    });
  }, [sortedEpisodes, searchQuery]);

  return (
    <aside
      className="hidden shrink-0 flex-col overflow-hidden border-r transition-[width] duration-200 ease-out lg:flex"
      style={{
        width: isOpen ? width : 0,
        background: "var(--surface)",
        borderColor: "var(--border-light)",
      }}
      data-testid="episode-sidebar"
    >
      {/* Search */}
      <div
        className="border-b px-3 py-3 pb-2.5"
        style={{ borderColor: "var(--border-light)" }}
      >
        <div
          className="flex items-center gap-[6px] rounded-[9px] px-[11px] py-[6px]"
          style={{ background: "var(--bg-alt)" }}
        >
          <Search size={19} style={{ color: "var(--ink-muted)" }} />
          <input
            ref={inputRef}
            type="text"
            placeholder="회차 검색..."
            onInput={handleSearchInput}
            className="w-full border-none bg-transparent text-[15px] outline-none"
            style={{ color: "var(--ink)" }}
          />
          {searchQuery && (
            <button
              type="button"
              className="inline-flex h-[22px] w-[22px] items-center justify-center"
              onClick={() => {
                if (inputRef.current) inputRef.current.value = "";
                setSearchQuery("");
              }}
              aria-label="검색 초기화"
            >
              <X size={15} style={{ color: "var(--ink-muted)" }} />
            </button>
          )}
        </div>
      </div>

      {/* Episode list */}
      <div className="flex-1 overflow-auto p-2">
        {filteredEpisodes.map((ep) => {
          const isActive = ep.id === activeEpisodeId;
          const statusDisplay = EDITOR_STATUS_DISPLAY[ep.status];

          return (
            <button
              key={ep.id}
              type="button"
              className={`flex w-full items-center gap-[9px] rounded-[9px] px-3 py-2 text-left text-[15px] transition-all duration-100 ${
                isActive ? "font-semibold" : ""
              }`}
              style={{
                background: isActive ? "var(--coral-light)" : "transparent",
                color: isActive ? "var(--coral)" : "var(--ink-light)",
              }}
              onClick={() => router.push(`/editor/${workId}/${ep.id}`)}
              data-active={isActive}
            >
              <span
                className="min-w-[35px] shrink-0 font-mono text-[13px] font-semibold"
                style={{
                  color: isActive ? "var(--coral)" : "var(--ink-muted)",
                }}
              >
                {ep.episodeNumber}
              </span>
              <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">
                {ep.title ?? `${ep.episodeNumber}화`}
              </span>
              <div
                className="h-[6px] w-[6px] shrink-0 rounded-full"
                style={{ background: statusDisplay.color }}
                aria-label={statusDisplay.label}
              />
            </button>
          );
        })}
      </div>
    </aside>
  );
}
