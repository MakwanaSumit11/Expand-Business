import { LifecycleStage } from "@prisma/client";

/**
 * Derives customer lifecycle stage from visit count and recency:
 * - LAPSED: last visit > 60 days ago
 * - AT_RISK: last visit 31-60 days ago
 * - NEW: visitCount <= 1 and recent (<= 30 days)
 * - ACTIVE: visitCount >= 2 and recent (<= 30 days)
 */
export function computeLifecycleStage(
  visitCount: number,
  lastVisitAt: Date | null | undefined,
  now = new Date()
): LifecycleStage {
  if (!lastVisitAt) {
    return visitCount >= 2 ? LifecycleStage.ACTIVE : LifecycleStage.NEW;
  }

  const daysSinceVisit = (now.getTime() - lastVisitAt.getTime()) / (1000 * 60 * 60 * 24);
  if (daysSinceVisit > 60) return LifecycleStage.LAPSED;
  if (daysSinceVisit > 30) return LifecycleStage.AT_RISK;
  return visitCount <= 1 ? LifecycleStage.NEW : LifecycleStage.ACTIVE;
}

/**
 * Generates a short readable referral code from a customer name/phone + random suffix.
 */
export function generateReferralCode(seed?: string | null): string {
  const clean = (seed ?? "REELO")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4)
    .padEnd(4, "X");
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${clean}${suffix}`;
}
