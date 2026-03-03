import {
  User,
  Map,
  Sword,
  Flame,
  Building,
  CalendarDays,
  Swords,
  Dna,
  Scale,
  Clock,
  Target,
  Award,
  type LucideIcon,
} from "lucide-react";
import type { CodexCategory } from "@/core/types/codex";
import { cn } from "@/core/utils/cn";

const CATEGORY_CONFIG: Record<CodexCategory, { icon: LucideIcon; bg: string; text: string; label: string }> = {
  character: { icon: User, bg: "bg-violet-500/10", text: "text-violet-500", label: "등장인물" },
  place: { icon: Map, bg: "bg-green-500/10", text: "text-green-600", label: "장소" },
  item: { icon: Sword, bg: "bg-slate-500/10", text: "text-slate-600", label: "아이템" },
  skill: { icon: Flame, bg: "bg-blue-500/10", text: "text-blue-500", label: "스킬" },
  organization: { icon: Building, bg: "bg-red-500/10", text: "text-red-500", label: "조직" },
  event: { icon: CalendarDays, bg: "bg-pink-500/10", text: "text-pink-500", label: "이벤트" },
  faction: { icon: Swords, bg: "bg-rose-500/10", text: "text-rose-500", label: "세력" },
  race: { icon: Dna, bg: "bg-cyan-500/10", text: "text-cyan-600", label: "종족" },
  rule: { icon: Scale, bg: "bg-amber-500/10", text: "text-amber-600", label: "법칙" },
  timeline: { icon: Clock, bg: "bg-indigo-500/10", text: "text-indigo-500", label: "시간선" },
  quest: { icon: Target, bg: "bg-emerald-500/10", text: "text-emerald-600", label: "퀘스트" },
  title: { icon: Award, bg: "bg-orange-500/10", text: "text-orange-500", label: "칭호" },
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
        style={{ width: size + (size < 24 ? 16 : 20), height: size + (size < 24 ? 16 : 20) }}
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

// Must match the Tailwind text classes in CATEGORY_CONFIG above
const CATEGORY_HEX_COLORS: Record<CodexCategory, string> = {
  character: "#8B5CF6", // violet-500
  place: "#16A34A",     // green-600
  item: "#475569",      // slate-600
  skill: "#3B82F6",     // blue-500
  organization: "#EF4444", // red-500
  event: "#EC4899",     // pink-500
  faction: "#F43F5E",   // rose-500
  race: "#0891B2",      // cyan-600
  rule: "#D97706",      // amber-600
  timeline: "#6366F1",  // indigo-500
  quest: "#059669",     // emerald-600
  title: "#F97316",     // orange-500
};

export function getCategoryHexColor(category: CodexCategory): string {
  return CATEGORY_HEX_COLORS[category];
}
