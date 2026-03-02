import {
  User,
  Map,
  Sword,
  Zap,
  Building,
  CalendarDays,
  Box,
  type LucideIcon,
} from "lucide-react";
import type { CodexCategory } from "@/core/types/codex";
import { cn } from "@/core/utils/cn";

const CATEGORY_CONFIG: Record<CodexCategory, { icon: LucideIcon; bg: string; text: string; label: string }> = {
  character: { icon: User, bg: "bg-purple/10", text: "text-purple", label: "인물" },
  place: { icon: Map, bg: "bg-success/10", text: "text-success", label: "장소" },
  item: { icon: Sword, bg: "bg-warning/10", text: "text-warning", label: "아이템" },
  skill: { icon: Zap, bg: "bg-info/10", text: "text-info", label: "스킬" },
  organization: { icon: Building, bg: "bg-coral-light", text: "text-coral", label: "조직" },
  event: { icon: CalendarDays, bg: "bg-ink-muted/10", text: "text-ink-light", label: "이벤트" },
  custom: { icon: Box, bg: "bg-bg-alt", text: "text-ink-light", label: "커스텀" },
};

interface CategoryIconProps {
  category: CodexCategory;
  size?: number;
  showBackground?: boolean;
  className?: string;
}

export function CategoryIcon({
  category,
  size = 16,
  showBackground = false,
  className,
}: CategoryIconProps) {
  const config = CATEGORY_CONFIG[category];
  const Icon = config.icon;

  if (showBackground) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-lg",
          config.bg,
          config.text,
          className,
        )}
        style={{ width: size + 12, height: size + 12 }}
      >
        <Icon size={size} />
      </span>
    );
  }

  return <Icon size={size} className={cn(config.text, className)} />;
}

export function getCategoryLabel(category: CodexCategory): string {
  return CATEGORY_CONFIG[category].label;
}

export function getCategoryColor(category: CodexCategory): string {
  return CATEGORY_CONFIG[category].text;
}
