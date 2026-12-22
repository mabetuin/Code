/**
 * Game layer (F31, F32), as explainable rules. Design rules from the
 * specification: rewards come from mastery and regularity, never from driving
 * speed; a mock exam earns nothing; an absence is never punished (no streak to
 * lose, no virtual currency, no random draw).
 */
export type ProgressEntry = {
  itemId: string;
  theme: string;
  correct: boolean;
  /** Local calendar date YYYY-MM-DD. */
  date: string;
  source: "practice" | "review" | "placement" | "scene" | "exam";
  /** Time of the answer (ms since 1970); absent on answers kept before phase 5. */
  at?: number;
};

export const MASTERY_WINDOW = 10;
export const MASTERY_MIN_ANSWERS = 5;
export const MASTERY_THRESHOLD = 0.8;
export const POINTS_PER_RIGHT_ANSWER = 10;
export const POINTS_PER_ACTIVE_DAY = 20;
export const LEVEL_POINTS = 200;
export const DAY_BADGES = [3, 7, 30] as const;

export type Mastery = { ratio: number | null; answered: number };

/** Share of right answers among the last answers of each theme. */
export function masteryByTheme(
  entries: readonly ProgressEntry[],
): Record<string, Mastery> {
  const byTheme = new Map<string, boolean[]>();
  for (const e of entries)
    byTheme.set(e.theme, [...(byTheme.get(e.theme) ?? []), e.correct]);
  const result: Record<string, Mastery> = {};
  for (const [theme, answers] of byTheme) {
    const recent = answers.slice(-MASTERY_WINDOW);
    result[theme] = {
      answered: recent.length,
      ratio:
        recent.length < MASTERY_MIN_ANSWERS
          ? null
          : recent.filter(Boolean).length / recent.length,
    };
  }
  return result;
}

export type Stage = {
  theme: string;
  state: "locked" | "open" | "mastered";
  mastery: Mastery;
};

/** F31: the first stage is open; each next one opens at 80 % mastery of the previous. */
export function mapStages(
  order: readonly string[],
  mastery: Record<string, Mastery>,
): Stage[] {
  let previousMastered = true;
  return order.map((theme) => {
    const m = mastery[theme] ?? { ratio: null, answered: 0 };
    const mastered = m.ratio !== null && m.ratio >= MASTERY_THRESHOLD;
    const state = !previousMastered ? "locked" : mastered ? "mastered" : "open";
    previousMastered = mastered && state !== "locked";
    return { theme, state, mastery: m };
  });
}

function rewarded(entries: readonly ProgressEntry[]): ProgressEntry[] {
  return entries.filter((e) => e.source !== "exam");
}

/** F32: points for right answers (once per item and per day) and for each active day. */
export function points(entries: readonly ProgressEntry[]): number {
  const kept = rewarded(entries);
  const rightOnce = new Set(
    kept.filter((e) => e.correct).map((e) => `${e.itemId}|${e.date}`),
  );
  const days = new Set(kept.map((e) => e.date));
  return (
    rightOnce.size * POINTS_PER_RIGHT_ANSWER + days.size * POINTS_PER_ACTIVE_DAY
  );
}

export function levelOf(total: number): {
  level: number;
  into: number;
  next: number;
} {
  return {
    level: Math.floor(total / LEVEL_POINTS) + 1,
    into: total % LEVEL_POINTS,
    next: LEVEL_POINTS,
  };
}

/** F32: one badge per mastered theme, and badges for 3, 7 and 30 days of practice (not necessarily in a row). */
export function badges(
  entries: readonly ProgressEntry[],
  mastery: Record<string, Mastery>,
): string[] {
  const earned = Object.entries(mastery)
    .filter(([, m]) => m.ratio !== null && m.ratio >= MASTERY_THRESHOLD)
    .map(([theme]) => `theme:${theme}`);
  const days = new Set(rewarded(entries).map((e) => e.date)).size;
  for (const n of DAY_BADGES) if (days >= n) earned.push(`days:${n}`);
  return earned;
}
