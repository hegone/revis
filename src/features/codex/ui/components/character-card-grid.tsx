"use client";

import { useMemo, useState, useEffect } from "react";
import { Users, Search } from "lucide-react";
import type { CodexEntry, CharacterRelation, CodexChangelog } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
import { CharacterCard } from "@/features/codex/ui/components/character-card";
import { CharacterListRow } from "@/features/codex/ui/components/character-list-row";
import type { CodexViewMode } from "@/features/codex/ui/hooks/use-codex-filters";

interface CharacterCardGridProps {
  characters: CodexEntry[];
  relations: CharacterRelation[];
  recentChanges: CodexChangelog[];
  hasSearchQuery?: boolean;
  epRange: { from: number | null; to: number | null };
  viewMode?: CodexViewMode;
  showSectionTitle?: boolean;
  onSelect: (entry: CodexEntry) => void;
}

function findProtagonistId(characters: CodexEntry[]): string | null {
  if (characters.length === 0) return null;
  // Protagonist = character mentioned in the most relations or first character
  // For now, use the character with the earliest firstEpisode and status "confirmed"
  const confirmed = characters.filter((c) => c.status === "confirmed");
  const pool = confirmed.length > 0 ? confirmed : characters;

  let protagonist = pool[0];
  for (const char of pool) {
    const charFirst = char.firstEpisode ?? Infinity;
    const protFirst = protagonist.firstEpisode ?? Infinity;
    if (charFirst < protFirst) {
      protagonist = char;
    }
  }

  return protagonist.id;
}

export function CharacterCardGrid({
  characters,
  relations,
  recentChanges,
  hasSearchQuery,
  epRange,
  viewMode = "grid",
  showSectionTitle = true,
  onSelect,
}: CharacterCardGridProps) {
  const protagonistId = useMemo(() => findProtagonistId(characters), [characters]);

  const getRelationsForCharacter = useMemo(() => {
    return (characterId: string) =>
      relations.filter(
        (rel) => rel.characterAId === characterId || rel.characterBId === characterId,
      );
  }, [relations]);

  const getChangesForEntry = useMemo(() => {
    const changesByEntry = new Map<string, CodexChangelog[]>();
    for (const change of recentChanges) {
      const existing = changesByEntry.get(change.codexEntryId) ?? [];
      existing.push(change);
      changesByEntry.set(change.codexEntryId, existing);
    }
    return (entryId: string) => changesByEntry.get(entryId) ?? [];
  }, [recentChanges]);

  const characterNames = useMemo(() => {
    const nameMap = new Map<string, string>();
    for (const char of characters) {
      nameMap.set(char.id, char.name);
    }
    return nameMap;
  }, [characters]);

  const sorted = useMemo(() => {
    return [...characters].sort((a, b) => {
      if (a.id === protagonistId) return -1;
      if (b.id === protagonistId) return 1;
      return a.name.localeCompare(b.name, "ko");
    });
  }, [characters, protagonistId]);

  // Only animate on initial mount — skip stagger on filter/search changes
  const [hasAnimated, setHasAnimated] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setHasAnimated(true), sorted.length * 60 + 300);
    return () => clearTimeout(timeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- mount-only

  if (characters.length === 0) {
    return hasSearchQuery ? (
      <EmptyState
        icon={<Search size={24} />}
        title="검색 결과에 해당하는 인물이 없습니다"
        description="다른 검색어를 시도해보세요."
      />
    ) : (
      <EmptyState
        icon={<Users size={24} />}
        title="등록된 인물이 없습니다"
        description="새 설정에서 인물을 추가해보세요."
      />
    );
  }

  return (
    <div className="mb-8">
      {showSectionTitle && (
        <h2 className="mb-3 font-serif text-xl font-bold text-ink">인물</h2>
      )}

      {viewMode === "list" ? (
        <div className="flex flex-col">
          {sorted.map((character, index) => (
            <div
              key={character.id}
              className={hasAnimated ? undefined : "animate-card-enter"}
              style={hasAnimated ? undefined : { animationDelay: `${index * 60}ms` }}
            >
              <CharacterListRow
                entry={character}
                epRange={epRange}
                onClick={() => onSelect(character)}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {sorted.map((character, index) => (
            <div
              key={character.id}
              className={hasAnimated ? undefined : "animate-card-enter"}
              style={hasAnimated ? undefined : { animationDelay: `${index * 60}ms` }}
            >
              <CharacterCard
                entry={character}
                isProtagonist={character.id === protagonistId}
                relations={getRelationsForCharacter(character.id)}
                recentChanges={getChangesForEntry(character.id)}
                characterNames={characterNames}
                epRange={epRange}
                onClick={() => onSelect(character)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
