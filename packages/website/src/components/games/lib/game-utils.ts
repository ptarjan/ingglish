/** How hard a question is, from 1 (easy). */
export type Tier = 1 | 2 | 3;

const TIER_LABELS: Record<Tier, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

export const getTierLabel = ({ tier }: { tier: Tier }): string => TIER_LABELS[tier];

/** Creates a score label function with custom messages for each threshold. */
export function makeScoreLabel(labels: {
  good: string;
  great: string;
  low: string;
  ok: string;
}): (pct: number) => string {
  return (pct) => {
    if (pct >= 90) {
      return labels.great;
    }
    if (pct >= 70) {
      return labels.good;
    }
    if (pct >= 50) {
      return labels.ok;
    }
    return labels.low;
  };
}
