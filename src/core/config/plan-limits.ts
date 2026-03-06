import type { UserPlan } from "@/core/types/work";

interface PlanLimits {
  maxWorks: number;
  maxCodexEntries: number;
  maxProofreadJobsPerMonth: number | null;
  label: string;
}

/**
 * Centralized plan constraints. Every feature limit should reference
 * this constant instead of hardcoding numeric values.
 */
export const PLAN_LIMITS: Record<UserPlan, PlanLimits> = {
  free: {
    maxWorks: 1,
    maxCodexEntries: 50,
    maxProofreadJobsPerMonth: null,
    label: "무료",
  },
  pro: {
    maxWorks: 3,
    maxCodexEntries: Infinity,
    maxProofreadJobsPerMonth: Infinity,
    label: "Pro",
  },
  master: {
    maxWorks: Infinity,
    maxCodexEntries: Infinity,
    maxProofreadJobsPerMonth: Infinity,
    label: "Master",
  },
};
