import {
  MASTERY_THRESHOLD,
  type Mastery,
} from "@/domains/simulation/domain/progress";

/**
 * F14: readiness for the exam, as an explainable rule shown to the learner.
 * - Score: average mastery of the themes (last 10 answers of each theme; a
 *   theme with fewer than 5 answers counts 0).
 * - Ready: every theme at 80 % or more, and the last 3 mock exams passed.
 */
export const READY_EXAMS = 3;

export type Readiness = {
  percent: number;
  themesMastered: number;
  themesTotal: number;
  examsPassed: number;
  examsCounted: number;
  ready: boolean;
};

export function readiness(
  themes: readonly string[],
  mastery: Readonly<Record<string, Mastery>>,
  exams: readonly { at: number; passed: boolean }[],
): Readiness {
  const ratios = themes.map((t) => mastery[t]?.ratio ?? 0);
  const mean = ratios.reduce((sum, r) => sum + r, 0) / (themes.length || 1);
  const themesMastered = ratios.filter((r) => r >= MASTERY_THRESHOLD).length;
  const recent = [...exams].sort((a, b) => a.at - b.at).slice(-READY_EXAMS);
  const examsPassed = recent.filter((e) => e.passed).length;
  return {
    percent: Math.round(mean * 100),
    themesMastered,
    themesTotal: themes.length,
    examsPassed,
    examsCounted: recent.length,
    ready: themesMastered === themes.length && examsPassed === READY_EXAMS,
  };
}
