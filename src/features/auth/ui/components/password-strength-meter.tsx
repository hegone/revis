import { cn } from "@/core/utils/cn";

interface PasswordStrengthMeterProps {
  password: string;
}

const STRENGTH_LEVELS = [
  { color: "bg-transparent", textColor: "text-transparent", label: "" },
  { color: "bg-error", textColor: "text-error", label: "더 길게 입력해주세요" },
  {
    color: "bg-warning",
    textColor: "text-warning",
    label: "좋아요, 조금 더 길면 안전해요",
  },
  {
    color: "bg-info",
    textColor: "text-info",
    label: "거의 완벽해요",
  },
  {
    color: "bg-success",
    textColor: "text-success",
    label: "매우 안전합니다",
  },
] as const;

function calculateStrength(password: string): number {
  if (password.length === 0) return 0;
  if (password.length >= 12 && /[A-Z]/.test(password) && /\d/.test(password)) {
    return 4;
  }
  if (password.length >= 10 && /\d/.test(password)) return 3;
  if (password.length >= 8) return 2;
  return 1;
}

export function PasswordStrengthMeter({
  password,
}: PasswordStrengthMeterProps) {
  const strength = calculateStrength(password);
  const level = STRENGTH_LEVELS[strength];

  if (password.length === 0) return null;

  return (
    <div className="auth-animated -mt-1.5 mb-3.5 animate-[auth-fade-in_0.2s_ease_both]">
      <div className="mb-1.5 flex gap-[3px]">
        {[1, 2, 3, 4].map((bar) => (
          <div
            key={bar}
            className={cn(
              "auth-animated h-[3px] flex-1 rounded-sm transition-all duration-300",
              bar <= strength ? level.color : "bg-border-light",
            )}
            style={{ transitionTimingFunction: "cubic-bezier(.16,1,.3,1)" }}
          />
        ))}
      </div>
      <span className={cn("text-[11px] font-medium", level.textColor)}>
        {level.label}
      </span>
    </div>
  );
}
