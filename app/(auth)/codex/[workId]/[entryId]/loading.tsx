export default function EntryPageLoading() {
  return (
    <main className="flex min-h-0 flex-1" role="status" aria-live="polite">
      <span className="sr-only">로딩 중...</span>

      {/* Main column */}
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl px-8 py-6">
          {/* Hero gradient */}
          <div className="mb-8">
            <div className="h-28 rounded-t-xl bg-bg-alt shimmer" />
            <div className="pt-14 px-8">
              {/* Breadcrumb */}
              <div className="mb-3 h-4 w-32 rounded bg-bg-alt shimmer" />
              {/* Name */}
              <div className="mb-3 h-9 w-64 rounded bg-bg-alt shimmer" />
              {/* Badges */}
              <div className="flex gap-3">
                <div className="h-7 w-12 rounded bg-bg-alt shimmer" />
                <div className="h-7 w-16 rounded bg-bg-alt shimmer" />
                <div className="h-7 w-28 rounded bg-bg-alt shimmer" />
              </div>
              {/* Description */}
              <div className="mt-4 h-5 w-full max-w-md rounded bg-bg-alt shimmer" />
            </div>
          </div>

          {/* Attribute cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-xl border border-border p-5">
                <div className="mb-3 h-4 w-16 rounded bg-bg-alt shimmer" />
                <div className="h-10 rounded bg-bg-alt shimmer" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sidebar skeleton */}
      <aside className="hidden w-72 shrink-0 border-l border-border bg-surface lg:block">
        <div className="p-5 space-y-4">
          <div className="h-3 w-12 rounded bg-bg-alt shimmer" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between">
              <div className="h-3 w-16 rounded bg-bg-alt shimmer" />
              <div className="h-5 w-20 rounded bg-bg-alt shimmer" />
            </div>
          ))}
        </div>
      </aside>
    </main>
  );
}
