"use client";

import { useMemo } from "react";
import { Users } from "lucide-react";
import type { CodexEntry, CharacterRelation, CodexChangelog } from "@/core/types/codex";
import { EmptyState } from "@/core/ui/empty-state";
import { CharacterCard } from "@/features/codex/ui/components/character-card";

interface CharacterCardGridProps {
  characters: CodexEntry[];
  relations: CharacterRelation[];
  recentChanges: CodexChangelog[];
  epRange: { from: number | null; to: number | null };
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
  epRange,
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

  const sorted = useMemo(() => {
    return [...characters].sort((a, b) => {
      if (a.id === protagonistId) return -1;
      if (b.id === protagonistId) return 1;
      return a.name.localeCompare(b.name, "ko");
    });
  }, [characters, protagonistId]);

  if (characters.length === 0) {
    return (
      <EmptyState
        icon={<Users size={24} />}
        title="등록된 인물이 없습니다"
        description="새 설정에서 인물을 추가해보세요."
      />
    );
  }

  return (
    <div className="mb-8">
      <h2 className="mb-3 text-sm font-semibold text-ink-light">인물</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {sorted.map((character) => (
          <CharacterCard
            key={character.id}
            entry={character}
            isProtagonist={character.id === protagonistId}
            relations={getRelationsForCharacter(character.id)}
            recentChanges={getChangesForEntry(character.id)}
            epRange={epRange}
            onClick={() => onSelect(character)}
          />
        ))}
      </div>
    </div>
  );
}
