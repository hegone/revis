"use client";

import type { Episode } from "@/core/types/episode";
import type { Work } from "@/core/types/work";

interface EditorPageContentProps {
  work: Work;
  episode: Episode;
  episodes: Episode[];
}

export function EditorPageContent({ work, episode }: EditorPageContentProps) {
  return (
    <div className="flex h-screen flex-col bg-bg font-sans text-ink">
      <div className="flex flex-1 items-center justify-center">
        <p className="text-ink-muted">
          에디터 로딩 중... ({work.title} — {episode.episodeNumber}화)
        </p>
      </div>
    </div>
  );
}
