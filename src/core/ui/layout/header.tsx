"use client";

import { Search, Bell, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useSidebar } from "@/core/ui/layout/sidebar-context";

export function Header() {
  const { collapsed, toggle } = useSidebar();

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border-light bg-surface px-8 py-3.5">
      <div className="flex items-center gap-3">
        {/* Sidebar toggle */}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "사이드바 열기" : "사이드바 접기"}
          className="hidden rounded-md p-1.5 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 md:flex"
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>

        {/* Search placeholder */}
        <div className="flex w-[260px] items-center gap-2 rounded-md bg-bg-alt px-3.5 py-1.5 text-sm text-ink-muted">
          <Search size={16} />
          <span>검색...</span>
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-4">
        <button className="relative text-ink-muted" aria-label="알림">
          <Bell size={18} />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-surface bg-coral" />
        </button>
        <div className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md bg-ink text-sm font-semibold text-white">
          작
        </div>
      </div>
    </header>
  );
}
