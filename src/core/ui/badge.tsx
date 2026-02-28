import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/core/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-[8px] px-2.5 py-1 text-xs font-semibold",
  {
    variants: {
      variant: {
        default: "bg-bg-alt text-ink-muted",
        coral: "bg-coral-light text-coral",
        success: "bg-success/10 text-success",
        warning: "bg-warning/10 text-warning",
        error: "bg-error/10 text-error",
        info: "bg-info/10 text-info",
        purple: "bg-purple/10 text-purple",
        muted: "bg-bg-alt text-ink-muted",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
