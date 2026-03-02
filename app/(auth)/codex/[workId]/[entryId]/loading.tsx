export default function EntryPageLoading() {
  return (
    <main className="mx-auto max-w-3xl p-7">
      {/* Breadcrumb skeleton */}
      <div className="mb-6 h-4 w-32 animate-pulse rounded bg-bg-alt" />
      {/* Name skeleton */}
      <div className="mb-4 h-8 w-64 animate-pulse rounded bg-bg-alt" />
      {/* Grade + episode range */}
      <div className="mb-8 flex gap-4">
        <div className="h-6 w-12 animate-pulse rounded bg-bg-alt" />
        <div className="h-6 w-24 animate-pulse rounded bg-bg-alt" />
      </div>
      {/* Section skeletons */}
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="mb-6">
          <div className="mb-2 h-3 w-16 animate-pulse rounded bg-bg-alt" />
          <div className="h-16 animate-pulse rounded bg-bg-alt" />
        </div>
      ))}
    </main>
  );
}
