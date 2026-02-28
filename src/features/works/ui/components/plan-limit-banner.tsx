import { cn } from "@/core/utils/cn";
import { Button } from "@/core/ui/button";

interface PlanLimitBannerProps {
  className?: string;
}

export function PlanLimitBanner({ className }: PlanLimitBannerProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-lg border border-coral/10 bg-coral/5 px-4 py-3.5",
        className,
      )}
    >
      <p className="text-sm leading-relaxed text-ink-light">
        무료 플랜의 작품 한도(1개)에 도달했어요.{" "}
        <span className="font-semibold text-coral">Pro 플랜</span>으로 업그레이드하면 3작품까지
        관리할 수 있어요.
      </p>
      <Button variant="coral" size="sm" className="ml-4 shrink-0">
        업그레이드
      </Button>
    </div>
  );
}
