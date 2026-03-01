"use client";

import {
  AlertTriangle,
  Bookmark,
  Layers,
  Sword,
  User,
} from "lucide-react";

type AssistantTab = "codex" | "contradiction" | "foreshadow";

interface AssistantSidebarProps {
  isOpen: boolean;
  activeTab: AssistantTab;
  onTabChange: (tab: AssistantTab) => void;
  width?: number;
  isResizing?: boolean;
}

const TABS: { id: AssistantTab; label: string; badge: string; icon: typeof Layers }[] = [
  { id: "codex", label: "코덱스", badge: "12", icon: Layers },
  { id: "contradiction", label: "모순", badge: "3", icon: AlertTriangle },
  { id: "foreshadow", label: "복선", badge: "5", icon: Bookmark },
];

function CodexPanel() {
  return (
    <div className="flex flex-col gap-[9px]">
      <div
        className="rounded-[11px] border p-3"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border-light)",
        }}
      >
        <div className="mb-1 flex items-center gap-[9px]">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]"
            style={{
              background: "rgba(59, 130, 246, 0.07)",
              color: "var(--info)",
            }}
          >
            <User size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-base font-semibold">김서연 (주인공)</div>
          </div>
          <span
            className="rounded-[5px] px-2 py-px text-[13px] font-medium"
            style={{
              background: "var(--bg-alt)",
              color: "var(--ink-muted)",
            }}
          >
            캐릭터
          </span>
        </div>
        <p
          className="text-[15px] leading-relaxed"
          style={{ color: "var(--ink-light)" }}
        >
          17세 고등학생, 은발에 붉은 눈...
        </p>
      </div>

      <div
        className="rounded-[11px] border p-3"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border-light)",
        }}
      >
        <div className="mb-1 flex items-center gap-[9px]">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]"
            style={{
              background: "rgba(139, 92, 246, 0.07)",
              color: "var(--purple)",
            }}
          >
            <Sword size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-base font-semibold">파멸의 검</div>
          </div>
          <span
            className="rounded-[5px] px-2 py-px text-[13px] font-medium"
            style={{
              background: "var(--bg-alt)",
              color: "var(--ink-muted)",
            }}
          >
            아이템
          </span>
        </div>
        <p
          className="text-[15px] leading-relaxed"
          style={{ color: "var(--ink-light)" }}
        >
          고대 용족이 만든 저주받은 검...
        </p>
      </div>
    </div>
  );
}

function ContradictionPanel() {
  return (
    <div className="flex flex-col gap-[9px]">
      {/* High severity */}
      <div
        className="rounded-[11px] border p-[11px_14px]"
        style={{
          background: "rgba(220, 38, 38, 0.025)",
          borderColor: "rgba(220, 38, 38, 0.15)",
        }}
      >
        <div className="mb-1 flex items-center gap-[6px]">
          <div
            className="h-[8px] w-[8px] rounded-full"
            style={{ background: "var(--error)" }}
          />
          <span
            className="text-[13px] font-semibold"
            style={{ color: "var(--error)" }}
          >
            서연의 나이 불일치
          </span>
          <span
            className="rounded-[5px] px-2 py-px text-[13px] font-semibold"
            style={{
              background: "rgba(220, 38, 38, 0.08)",
              color: "var(--error)",
            }}
          >
            높음
          </span>
        </div>
        <p
          className="mb-[9px] text-[15px] leading-relaxed"
          style={{ color: "var(--ink-light)" }}
        >
          3화: &ldquo;17세&rdquo; vs 7화: &ldquo;19세&rdquo;
        </p>
        <div className="flex gap-[6px]">
          <button
            type="button"
            className="cursor-pointer rounded-[6px] border px-[11px] py-1 text-[13px]"
            style={{
              background: "none",
              borderColor: "var(--border)",
              color: "var(--ink-light)",
            }}
          >
            해결
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-[6px] border-none px-[11px] py-1 text-[13px]"
            style={{
              background: "var(--bg-alt)",
              color: "var(--ink-muted)",
            }}
          >
            무시
          </button>
        </div>
      </div>

      {/* Medium severity */}
      <div
        className="rounded-[11px] border p-[11px_14px]"
        style={{
          background: "rgba(245, 158, 11, 0.025)",
          borderColor: "rgba(245, 158, 11, 0.15)",
        }}
      >
        <div className="mb-1 flex items-center gap-[6px]">
          <div
            className="h-[8px] w-[8px] rounded-full"
            style={{ background: "var(--warning)" }}
          />
          <span
            className="text-[13px] font-semibold"
            style={{ color: "var(--warning)" }}
          >
            검의 이름 변경
          </span>
          <span
            className="rounded-[5px] px-2 py-px text-[13px] font-semibold"
            style={{
              background: "rgba(245, 158, 11, 0.08)",
              color: "var(--warning)",
            }}
          >
            보통
          </span>
        </div>
        <p
          className="mb-[9px] text-[15px] leading-relaxed"
          style={{ color: "var(--ink-light)" }}
        >
          1화: &ldquo;파멸의 검&rdquo; vs 5화: &ldquo;멸망의 검&rdquo;
        </p>
        <div className="flex gap-[6px]">
          <button
            type="button"
            className="cursor-pointer rounded-[6px] border px-[11px] py-1 text-[13px]"
            style={{
              background: "none",
              borderColor: "var(--border)",
              color: "var(--ink-light)",
            }}
          >
            해결
          </button>
          <button
            type="button"
            className="cursor-pointer rounded-[6px] border-none px-[11px] py-1 text-[13px]"
            style={{
              background: "var(--bg-alt)",
              color: "var(--ink-muted)",
            }}
          >
            무시
          </button>
        </div>
      </div>
    </div>
  );
}

function ForeshadowPanel() {
  return (
    <div className="flex flex-col gap-[9px]">
      {/* In progress */}
      <div
        className="rounded-[11px] border p-[11px_14px]"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border-light)",
        }}
      >
        <div className="mb-1 flex items-center gap-[6px]">
          <span
            className="rounded-[5px] px-2 py-px text-[13px] font-semibold"
            style={{
              background: "rgba(59, 130, 246, 0.08)",
              color: "var(--info)",
            }}
          >
            진행
          </span>
          <span className="text-[15px] font-semibold">서연의 출생 비밀</span>
        </div>
        <p
          className="mb-2 text-[13px]"
          style={{ color: "var(--ink-muted)" }}
        >
          설치: 1화 → 회수 예정: 15화
        </p>
        <div className="flex items-center gap-2">
          <div
            className="h-[8px] flex-1 overflow-hidden rounded-sm"
            style={{ background: "var(--border-light)" }}
          >
            <div
              className="h-full rounded-sm"
              style={{ width: "40%", background: "var(--info)" }}
            />
          </div>
          <span
            className="font-mono text-[13px] font-semibold"
            style={{ color: "var(--info)" }}
          >
            40%
          </span>
        </div>
      </div>

      {/* Register button */}
      <button
        type="button"
        className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-[9px] border border-dashed p-2.5 text-sm transition-colors duration-150 hover:border-[var(--coral)] hover:text-[var(--coral)]"
        style={{
          borderColor: "var(--border)",
          color: "var(--ink-muted)",
          background: "none",
        }}
      >
        + 복선 등록
      </button>
    </div>
  );
}

export function AssistantSidebar({
  isOpen,
  activeTab,
  onTabChange,
  width = 362,
  isResizing = false,
}: AssistantSidebarProps) {
  return (
    <aside
      className={`hidden shrink-0 flex-col overflow-hidden border-l transition-[width] ease-out lg:flex ${isResizing ? "duration-0" : "duration-200"}`}
      style={{
        width: isOpen ? width : 0,
        background: "var(--bg-alt)",
        borderColor: "var(--border-light)",
      }}
      data-testid="assistant-sidebar"
    >
      {/* Inner wrapper — fixed minWidth prevents content reflow during collapse */}
      <div className="flex min-h-0 flex-1 flex-col" style={{ width, minWidth: width }}>
        {/* Tab bar */}
        <div
          className="flex shrink-0 border-b px-[3px]"
          style={{ borderColor: "var(--border-light)" }}
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className="flex flex-1 cursor-pointer items-center justify-center gap-[5px] border-b-2 border-none bg-transparent py-3 text-[15px] font-medium transition-all duration-150"
                style={{
                  color: isActive ? "var(--coral)" : "var(--ink-muted)",
                  borderBottomColor: isActive ? "var(--coral)" : "transparent",
                  borderBottomWidth: 2,
                  borderBottomStyle: "solid",
                  fontWeight: isActive ? 600 : 500,
                }}
                onClick={() => onTabChange(tab.id)}
                role="tab"
                aria-selected={isActive}
              >
                <Icon size={20} />
                {tab.label}
                <span
                  className="rounded-[5px] px-[6px] py-px text-[13px]"
                  style={{
                    background: isActive
                      ? "rgba(240, 98, 94, 0.08)"
                      : "var(--bg-alt)",
                    color: isActive ? "var(--coral)" : "var(--ink-muted)",
                    fontWeight: 600,
                  }}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-auto p-3">
          {activeTab === "codex" && <CodexPanel />}
          {activeTab === "contradiction" && <ContradictionPanel />}
          {activeTab === "foreshadow" && <ForeshadowPanel />}
        </div>
      </div>
    </aside>
  );
}
