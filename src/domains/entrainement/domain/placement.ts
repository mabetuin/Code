/** A theme is mastered at 80 % right answers (same threshold as the map, F31). */
export const MASTERY_THRESHOLD = 0.8;

type Themed = { id: string; theme: string };

/**
 * F02: draws up to `size` questions, as evenly as possible over the themes
 * present in the pool (round robin over shuffled themes).
 */
export function pickPlacement(
  pool: readonly Themed[],
  size: number,
  random: () => number,
): string[] {
  const byTheme = new Map<string, string[]>();
  for (const q of pool)
    byTheme.set(q.theme, [...(byTheme.get(q.theme) ?? []), q.id]);
  for (const [theme, ids] of byTheme) {
    byTheme.set(
      theme,
      ids
        .map((id) => ({ id, r: random() }))
        .sort((a, b) => a.r - b.r)
        .map((x) => x.id),
    );
  }
  const picked: string[] = [];
  while (
    picked.length < size &&
    [...byTheme.values()].some((ids) => ids.length > 0)
  ) {
    for (const ids of byTheme.values()) {
      const next = ids.shift();
      if (next && picked.length < size) picked.push(next);
    }
  }
  return picked;
}

export type ThemeScore = { theme: string; correct: number; total: number };
export type PathStep = ThemeScore & { ratio: number; toStudy: boolean };

/**
 * Proposed learning path: themes below the threshold first, weakest first,
 * then mastered themes. The rule is shown to the learner as is (AI Act:
 * explainable rules, no machine learning in V1).
 */
export function proposePath(scores: readonly ThemeScore[]): PathStep[] {
  return scores
    .map((s) => {
      const ratio = s.total === 0 ? 0 : s.correct / s.total;
      return { ...s, ratio, toStudy: ratio < MASTERY_THRESHOLD };
    })
    .sort((a, b) => Number(b.toStudy) - Number(a.toStudy) || a.ratio - b.ratio);
}
