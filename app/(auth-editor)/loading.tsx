export default function EditorLoading() {
  return (
    <div className="flex h-screen flex-col bg-bg">
      {/* Title bar skeleton */}
      <div
        className="flex h-[60px] shrink-0 items-center gap-3 border-b px-[18px]"
        style={{ borderColor: "var(--border-light)", background: "var(--bg-alt)" }}
      >
        <div className="h-7 w-7 animate-pulse rounded-[6px] bg-border-light" />
        <div className="h-4 w-px bg-border-light" />
        <div className="h-4 w-16 animate-pulse rounded bg-border-light" />
        <div className="h-4 w-32 animate-pulse rounded bg-border-light" />
        <div className="flex-1" />
        <div className="h-4 w-20 animate-pulse rounded bg-border-light" />
      </div>

      {/* Toolbar skeleton */}
      <div
        className="flex h-[42px] shrink-0 items-center gap-2 border-b px-[18px]"
        style={{ borderColor: "var(--border-light)", background: "var(--surface)" }}
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-6 w-8 animate-pulse rounded bg-border-light" />
        ))}
      </div>

      {/* Main area skeleton */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar skeleton */}
        <div
          className="hidden w-[262px] shrink-0 border-r lg:block"
          style={{ borderColor: "var(--border-light)", background: "var(--surface)" }}
        >
          <div className="space-y-2 p-3">
            <div className="h-8 animate-pulse rounded-[9px] bg-border-light" />
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-9 animate-pulse rounded-[9px] bg-border-light" />
            ))}
          </div>
        </div>

        {/* Editor area skeleton */}
        <div className="flex flex-1 justify-center overflow-y-auto">
          <div className="w-full max-w-[875px] space-y-4 px-10 py-8">
            <div className="h-4 w-[85%] animate-pulse rounded bg-border-light" />
            <div className="h-4 w-[70%] animate-pulse rounded bg-border-light" />
            <div className="h-4 w-[90%] animate-pulse rounded bg-border-light" />
            <div className="h-4 w-[60%] animate-pulse rounded bg-border-light" />
            <div className="h-4 w-[80%] animate-pulse rounded bg-border-light" />
            <div className="h-4 w-[55%] animate-pulse rounded bg-border-light" />
          </div>
        </div>

        {/* Right sidebar skeleton */}
        <div
          className="hidden w-[362px] shrink-0 border-l lg:block"
          style={{ borderColor: "var(--border-light)", background: "var(--surface)" }}
        >
          <div className="space-y-2 p-3">
            <div className="flex gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-8 flex-1 animate-pulse rounded-[9px] bg-border-light" />
              ))}
            </div>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-[11px] bg-border-light" />
            ))}
          </div>
        </div>
      </div>

      {/* Footer skeleton */}
      <div
        className="flex h-10 shrink-0 items-center gap-4 border-t px-[22px]"
        style={{ borderColor: "var(--border-light)", background: "var(--bg-alt)" }}
      >
        <div className="h-3 w-24 animate-pulse rounded bg-border-light" />
        <div className="h-3 w-32 animate-pulse rounded bg-border-light" />
        <div className="flex-1" />
        <div className="h-3 w-20 animate-pulse rounded bg-border-light" />
      </div>
    </div>
  );
}
