"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Home,
  BookOpen,
  PenTool,
  Layers,
  AlertTriangle,
  Bookmark,
  Network,
  Calendar,
  BarChart3,
  Settings,
  Lock,
} from "lucide-react";
import { cn } from "@/core/utils/cn";

interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: typeof Home;
  readonly disabled?: boolean;
}

const WORK_ID_PATTERNS = [/^\/works\/([^/]+)/, /^\/codex\/([^/]+)/];

function extractWorkId(pathname: string): string | null {
  for (const pattern of WORK_ID_PATTERNS) {
    const match = pattern.exec(pathname);
    if (match?.[1]) return match[1];
  }
  return null;
}

function buildNavItems(workId: string | null): readonly NavItem[] {
  return [
    { href: "/dashboard", label: "대시보드", icon: Home },
    { href: "/works", label: "내 작품", icon: BookOpen },
    { href: "/editor", label: "에디터", icon: PenTool, disabled: true },
    {
      href: workId ? `/codex/${workId}` : "/codex",
      label: "코덱스",
      icon: Layers,
      disabled: !workId,
    },
    { href: "/contradictions", label: "모순 리포트", icon: AlertTriangle, disabled: true },
    { href: "/foreshadowing", label: "복선 트래커", icon: Bookmark, disabled: true },
    { href: "/relations", label: "관계도", icon: Network, disabled: true },
    { href: "/calendar", label: "연재 캘린더", icon: Calendar, disabled: true },
    { href: "/stats", label: "집필 통계", icon: BarChart3, disabled: true },
  ];
}

export function Sidebar() {
  const pathname = usePathname();
  const workId = extractWorkId(pathname);
  const navItems = buildNavItems(workId);

  return (
    <aside className="sticky top-0 hidden h-screen w-[230px] min-w-[230px] flex-col border-r border-border-light bg-surface p-5 md:flex">
      {/* Brand */}
      <Link href="/works" className="mb-7 flex shrink-0 items-center gap-2.5 px-3.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink font-display text-sm font-bold text-white">
          R
        </div>
        <span className="font-display text-lg font-semibold text-ink">Revis</span>
      </Link>

      {/* Navigation */}
      <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
        {navItems.map((navItem) => {
          const active = !navItem.disabled && pathname.startsWith(navItem.href);
          const Icon = navItem.icon;
          const baseClassName = cn(
            "flex items-center gap-2.5 rounded-md px-3.5 py-2 text-sm transition-colors",
            active ? "bg-coral-light font-semibold text-coral" : "text-ink-muted",
            !active && !navItem.disabled && "hover:bg-bg-alt hover:text-ink-light",
          );

          if (navItem.disabled) {
            return (
              <span
                key={navItem.href}
                aria-disabled="true"
                className={cn(baseClassName, "cursor-default opacity-40")}
              >
                <Icon size={20} className={active ? "stroke-coral" : ""} />
                <span>{navItem.label}</span>
                <Lock size={12} className="ml-auto" />
              </span>
            );
          }

          return (
            <Link key={navItem.href} href={navItem.href} className={baseClassName}>
              <Icon size={20} className={active ? "stroke-coral" : ""} />
              <span>{navItem.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Settings */}
      <span
        aria-disabled="true"
        className="flex shrink-0 cursor-default items-center gap-2.5 rounded-md px-3.5 py-2 text-sm text-ink-muted opacity-40"
      >
        <Settings size={20} />
        <span>설정</span>
        <Lock size={12} className="ml-auto" />
      </span>

      {/* Plan info */}
      <div className="mt-3 shrink-0 rounded-md border border-coral/10 bg-coral-light px-3 py-2.5">
        <p className="text-xs font-semibold text-coral">플랜 정보</p>
        <p className="mt-0.5 text-xs text-ink-muted">
          준비 중입니다.
        </p>
      </div>
    </aside>
  );
}
