export default function WorkDetailLoading() {
  return (
    <main className="flex-1 p-7">
      {/* Header skeleton */}
      <div className="mb-5 flex items-center gap-3">
        <div className="h-8 w-8 animate-pulse rounded-lg bg-border-light" />
        <div className="h-5 w-40 animate-pulse rounded bg-border-light" />
      </div>

      {/* Toolbar skeleton */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-9 w-48 animate-pulse rounded-lg bg-border-light" />
          <div className="h-9 w-24 animate-pulse rounded-lg bg-border-light" />
        </div>
        <div className="h-9 w-32 animate-pulse rounded-lg bg-border-light" />
      </div>

      {/* Episode rows skeleton */}
      <div className="space-y-1.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-4 rounded-lg border border-border-light px-4 py-3"
          >
            <div className="h-4 w-8 animate-pulse rounded bg-border-light" />
            <div className="h-4 w-48 animate-pulse rounded bg-border-light" />
            <div className="flex-1" />
            <div className="h-4 w-16 animate-pulse rounded bg-border-light" />
            <div className="h-4 w-20 animate-pulse rounded bg-border-light" />
          </div>
        ))}
      </div>
    </main>
  );
}
