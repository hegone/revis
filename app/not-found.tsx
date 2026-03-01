import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <span className="font-mono text-[64px] font-bold text-border">404</span>
        <h1 className="text-lg font-semibold">페이지를 찾을 수 없습니다</h1>
        <p className="text-sm text-ink-muted">
          요청하신 페이지가 존재하지 않거나, 이동되었을 수 있습니다.
        </p>
        <Link
          href="/works"
          className="rounded-[8px] bg-coral px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          작품 목록으로 돌아가기
        </Link>
      </div>
    </div>
  );
}
