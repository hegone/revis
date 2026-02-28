"use client";

import { Search, Bell } from "lucide-react";

export function Header() {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border-light bg-surface px-8 py-3.5">
      {/* Search placeholder */}
      <div
        className="flex items-center gap-2 rounded-md bg-bg-alt px-3.5 py-1.5 text-sm text-ink-muted"
        style={{ width: 260 }}
      >
        <Search size={16} />
        <span>검색...</span>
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
