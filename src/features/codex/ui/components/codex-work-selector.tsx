"use client";

import { useRouter } from "next/navigation";
import { Layers, BookOpen, ChevronRight } from "lucide-react";
import type { Work } from "@/core/types/work";
import { EmptyState } from "@/core/ui/empty-state";
import { cn } from "@/core/utils/cn";

interface CodexWorkSelectorProps {
  works: Work[];
}

const STATUS_LABELS: Record<string, string> = {
  active: "집필중",
  completed: "완결",
  hiatus: "휴재",
};

const STATUS_DOT_COLORS: Record<string, string> = {
  active: "bg-success",
  completed: "bg-info",
  hiatus: "bg-warning",
};

export function CodexWorkSelector({ works }: CodexWorkSelectorProps) {
  const router = useRouter();

  if (works.length === 0) {
    return (
      <main className="flex-1 p-7">
        <h1 className="mb-6 text-2xl font-bold text-ink">코덱스</h1>
        <EmptyState
          icon={<BookOpen size={24} />}
          title="작품이 없습니다"
          description="먼저 작품을 만들어주세요. 코덱스는 작품별로 설정을 관리합니다."
        />
      </main>
    );
  }

  return (
    <main className="flex-1 p-7">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">코덱스</h1>
        <p className="mt-1 text-sm text-ink-muted">
          설정을 관리할 작품을 선택해주세요.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {works.map((work) => (
          <button
            key={work.id}
            type="button"
            onClick={() => router.push(`/codex/${work.id}`)}
            className={cn(
              "group flex items-center gap-4 rounded-xl border border-border bg-surface p-5 text-left transition-all",
              "hover:-translate-y-0.5 hover:border-coral/30 hover:shadow-md",
            )}
          >
            {/* Icon */}
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-coral-light">
              <Layers size={20} className="text-coral" />
            </div>

            {/* Work info */}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-ink group-hover:text-coral transition-colors">
                {work.title}
              </p>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
                {work.genre && <span>{work.genre}</span>}
                {work.status && (
                  <span className="flex items-center gap-1">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        STATUS_DOT_COLORS[work.status] ?? "bg-ink-muted",
                      )}
                    />
                    {STATUS_LABELS[work.status] ?? work.status}
                  </span>
                )}
              </div>
            </div>

            {/* Arrow */}
            <ChevronRight
              size={16}
              className="shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-coral"
            />
          </button>
        ))}
      </div>
    </main>
  );
}
