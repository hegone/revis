export default function AuthLoading() {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="flex flex-col items-center gap-3">
        <div
          className="h-8 w-8 animate-spin rounded-full border-[3px] border-border-light border-t-coral"
        />
        <span className="text-sm text-ink-muted">불러오는 중...</span>
      </div>
    </div>
  );
}
