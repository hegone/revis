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
import { useSidebar } from "@/core/ui/layout/sidebar-context";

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
    },
    { href: "/contradictions", label: "모순 리포트", icon: AlertTriangle, disabled: true },
    { href: "/foreshadowing", label: "복선 트래커", icon: Bookmark, disabled: true },
    { href: "/relations", label: "관계도", icon: Network, disabled: true },
    { href: "/calendar", label: "연재 캘린더", icon: Calendar, disabled: true },
    { href: "/stats", label: "집필 통계", icon: BarChart3, disabled: true },
  ];
}

const NAV_EXPANDED = "gap-2.5 px-3.5";
const NAV_COLLAPSED = "justify-center gap-0 px-0";

export function Sidebar() {
  const pathname = usePathname();
  const { collapsed } = useSidebar();
  const workId = extractWorkId(pathname);
  const navItems = buildNavItems(workId);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen flex-col overflow-hidden border-r border-border-light bg-surface py-5 transition-all duration-300 ease-in-out md:flex",
        collapsed ? "w-[68px] min-w-[68px] px-2" : "w-[230px] min-w-[230px] px-4",
      )}
    >
      {/* Brand */}
      <Link
        href="/works"
        className={cn(
          "mb-7 flex shrink-0 items-center whitespace-nowrap transition-all duration-300",
          collapsed ? "justify-center gap-0 px-0" : "gap-2.5 px-3.5",
        )}
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink font-display text-sm font-bold text-white">
          R
        </div>
        <span
          className={cn(
            "font-display text-lg font-semibold text-ink transition-opacity duration-300",
            collapsed ? "w-0 opacity-0" : "opacity-100",
          )}
        >
          Revis
        </span>
      </Link>

      {/* Navigation */}
      <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
        {navItems.map((navItem) => {
          const active = !navItem.disabled && pathname.startsWith(navItem.href);
          const Icon = navItem.icon;
          const baseClassName = cn(
            "flex items-center whitespace-nowrap rounded-md py-2 text-sm transition-all duration-300",
            collapsed ? NAV_COLLAPSED : NAV_EXPANDED,
            active ? "bg-coral-light font-semibold text-coral" : "text-ink-muted",
            !active && !navItem.disabled && "hover:bg-bg-alt hover:text-ink-light",
          );

          if (navItem.disabled) {
            return (
              <span
                key={navItem.href}
                aria-disabled="true"
                title={collapsed ? navItem.label : undefined}
                className={cn(baseClassName, "cursor-default opacity-40")}
              >
                <Icon size={20} className={cn("shrink-0", active && "stroke-coral")} />
                <span className={cn(
                  "transition-opacity duration-300",
                  collapsed ? "w-0 overflow-hidden opacity-0" : "opacity-100",
                )}>
                  {navItem.label}
                </span>
                <Lock size={12} className={cn(
                  "ml-auto shrink-0 transition-opacity duration-300",
                  collapsed ? "w-0 overflow-hidden opacity-0" : "opacity-100",
                )} />
              </span>
            );
          }

          return (
            <Link
              key={navItem.href}
              href={navItem.href}
              title={collapsed ? navItem.label : undefined}
              className={baseClassName}
            >
              <Icon size={20} className={cn("shrink-0", active && "stroke-coral")} />
              <span className={cn(
                "transition-opacity duration-300",
                collapsed ? "w-0 overflow-hidden opacity-0" : "opacity-100",
              )}>
                {navItem.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Settings */}
      <span
        aria-disabled="true"
        title={collapsed ? "설정" : undefined}
        className={cn(
          "flex shrink-0 cursor-default items-center whitespace-nowrap rounded-md py-2 text-sm text-ink-muted opacity-40 transition-all duration-300",
          collapsed ? NAV_COLLAPSED : NAV_EXPANDED,
        )}
      >
        <Settings size={20} className="shrink-0" />
        <span className={cn(
          "transition-opacity duration-300",
          collapsed ? "w-0 overflow-hidden opacity-0" : "opacity-100",
        )}>
          설정
        </span>
        <Lock size={12} className={cn(
          "ml-auto shrink-0 transition-opacity duration-300",
          collapsed ? "w-0 overflow-hidden opacity-0" : "opacity-100",
        )} />
      </span>

      {/* Plan info */}
      <div className={cn(
        "shrink-0 overflow-hidden rounded-md border bg-coral-light px-3 transition-all duration-300 ease-in-out",
        collapsed
          ? "mt-0 max-h-0 border-transparent py-0 opacity-0"
          : "mt-3 max-h-20 border-coral/10 py-2.5 opacity-100",
      )}>
        <p className="whitespace-nowrap text-xs font-semibold text-coral">플랜 정보</p>
        <p className="mt-0.5 whitespace-nowrap text-xs text-ink-muted">
          준비 중입니다.
        </p>
      </div>
    </aside>
  );
}
