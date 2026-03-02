"use client";

import type { CodexEntry, CharacterRelation, CodexChangelog } from "@/core/types/codex";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";
import { CodexStatusBadge } from "@/features/codex/ui/components/codex-status-badge";

interface CharacterAttributes {
  appearance?: string;
  age?: string;
  personality?: string;
  affiliation?: string;
  grade?: string;
  gradeHistory?: string[];
  skills?: string[];
}

interface CharacterDetailViewProps {
  entry: CodexEntry;
  relations: CharacterRelation[];
  changelog: CodexChangelog[];
  characterNames: Map<string, string>;
  onRelationClick: (characterId: string) => void;
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        {title}
      </h3>
      {children}
    </div>
  );
}

export function CharacterDetailView({
  entry,
  relations,
  changelog,
  characterNames,
  onRelationClick,
}: CharacterDetailViewProps) {
  const attrs = entry.attributes as CharacterAttributes;

  return (
    <div>
      {/* Header */}
      <div className="mb-5">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="text-lg font-bold text-ink">{entry.name}</h2>
          <GradeBadge grade={attrs.grade} />
          {entry.status === "draft" && <CodexStatusBadge status="draft" />}
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-ink-muted">
          {attrs.affiliation && <span>{attrs.affiliation}</span>}
          {attrs.age && <span>· {attrs.age}</span>}
        </div>
      </div>

      {/* Speech samples */}
      {entry.speechSamples.length > 0 && (
        <DetailSection title="말투">
          <div className="space-y-2">
            {entry.speechSamples.map((sample, i) => (
              <div
                key={i}
                className="rounded-lg border border-coral/10 bg-coral-light px-3 py-2 text-sm italic text-ink-light"
              >
                &ldquo;{sample}&rdquo;
              </div>
            ))}
          </div>
        </DetailSection>
      )}

      {/* Skills */}
      {attrs.skills && attrs.skills.length > 0 && (
        <DetailSection title="스킬">
          <div className="flex flex-wrap gap-1.5">
            {attrs.skills.map((skill, i) => (
              <span
                key={i}
                className="rounded-md bg-info/10 px-2 py-1 text-xs font-medium text-info"
              >
                {skill}
              </span>
            ))}
          </div>
        </DetailSection>
      )}

      {/* Appearance */}
      {attrs.appearance && (
        <DetailSection title="외모">
          <p className="text-sm leading-relaxed text-ink-light">{attrs.appearance}</p>
        </DetailSection>
      )}

      {/* Personality */}
      {attrs.personality && (
        <DetailSection title="성격">
          <p className="text-sm leading-relaxed text-ink-light">{attrs.personality}</p>
        </DetailSection>
      )}

      {/* Grade history */}
      {attrs.gradeHistory && attrs.gradeHistory.length > 0 && (
        <DetailSection title="등급 변천">
          <div className="relative border-l-2 border-border pl-4">
            {attrs.gradeHistory.map((historyItem, i) => (
              <div key={i} className="relative mb-3 last:mb-0">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-surface bg-coral" />
                <p className="text-sm text-ink-light">{historyItem}</p>
              </div>
            ))}
          </div>
        </DetailSection>
      )}

      {/* Relations */}
      {relations.length > 0 && (
        <DetailSection title="관계">
          <div className="space-y-2">
            {relations.map((rel) => {
              const otherCharId =
                rel.characterAId === entry.id ? rel.characterBId : rel.characterAId;
              const otherName = characterNames.get(otherCharId) ?? "알 수 없음";
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onRelationClick(otherCharId)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-bg-alt"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-coral" />
                  <span className="font-medium text-ink">{otherName}</span>
                  <span className="text-ink-muted">— {rel.relationType}</span>
                  {rel.description && (
                    <span className="ml-auto truncate text-xs text-ink-muted">
                      {rel.description}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </DetailSection>
      )}

      {/* Episode range + changelog */}
      <div className="mt-6 border-t border-border pt-4">
        <div className="flex gap-4 text-xs text-ink-muted">
          {(entry.firstEpisode || entry.lastEpisode) && (
            <span>등장: {entry.firstEpisode ?? "?"}–{entry.lastEpisode ?? "?"}화</span>
          )}
        </div>

        {changelog.length > 0 && (
          <div className="mt-3">
            <p className="mb-2 text-xs font-medium text-ink-muted">변경 이력</p>
            <div className="space-y-1.5">
              {changelog.slice(0, 5).map((change) => (
                <div key={change.id} className="flex items-center gap-2 text-xs text-ink-muted">
                  <span className="rounded bg-bg-alt px-1.5 py-0.5 font-mono">
                    {change.changeType}
                  </span>
                  {change.fieldName && (
                    <span className="text-ink-light">{change.fieldName}</span>
                  )}
                  <span className="ml-auto text-ink-muted">
                    {new Date(change.createdAt).toLocaleDateString("ko-KR")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
