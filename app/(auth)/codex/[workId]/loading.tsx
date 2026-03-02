export default function CodexLoading() {
  return (
    <main className="flex-1 p-7">
      {/* Header skeleton */}
      <div className="mb-6 flex items-center justify-between">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-bg-alt" />
        <div className="flex gap-2">
          <div className="h-10 w-64 animate-pulse rounded-lg bg-bg-alt" />
          <div className="h-10 w-24 animate-pulse rounded-lg bg-bg-alt" />
        </div>
      </div>

      {/* Filter skeleton */}
      <div className="mb-6 flex gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-9 w-20 animate-pulse rounded-md bg-bg-alt" />
        ))}
      </div>

      {/* Character cards skeleton */}
      <div className="mb-8">
        <div className="mb-3 h-5 w-20 animate-pulse rounded bg-bg-alt" />
        <div className="grid grid-cols-2 gap-4">
          {/* Protagonist card - full width */}
          <div className="col-span-2 h-48 animate-pulse rounded-xl bg-bg-alt" />
          {/* Regular cards */}
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl bg-bg-alt" />
          ))}
        </div>
      </div>

      {/* World entries skeleton */}
      <div>
        <div className="mb-3 h-5 w-28 animate-pulse rounded bg-bg-alt" />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-bg-alt" />
          ))}
        </div>
      </div>
    </main>
  );
}
