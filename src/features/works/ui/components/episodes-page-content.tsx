"use client";

import type { Work } from "@/core/types/work";
import type { Episode } from "@/core/types/episode";

interface EpisodesPageContentProps {
  work: Work;
  initialEpisodes: Episode[];
}

export function EpisodesPageContent({
  work,
  initialEpisodes,
}: EpisodesPageContentProps) {
  return (
    <main className="flex-1 p-7">
      <h1 className="text-xl font-bold">{work.title}</h1>
      <p className="text-sm text-ink-muted">
        {initialEpisodes.length}개 회차
      </p>
    </main>
  );
}
