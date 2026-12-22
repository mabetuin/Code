import type { ExamFormat, QuestionType } from "./format";

export type PoolQuestion = { id: string; type: QuestionType; weight: number };

export class ExamAssemblyError extends Error {
  override name = "ExamAssemblyError";
}

/** Small deterministic generator (mulberry32), so exams can be replayed in tests. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/**
 * Draws a mock exam from the pool: the right number of questions, of the
 * allowed types and, when the format requires it, weights summing exactly to
 * `totalPoints` (swaps between drawn and remaining questions until reached).
 */
export function assembleExam(
  format: ExamFormat,
  pool: readonly PoolQuestion[],
  random: () => number,
): string[] {
  const eligible = shuffle(
    pool.filter((q) => format.questionTypes.includes(q.type)),
    random,
  );
  const n = format.questionCount;
  if (eligible.length < n) {
    throw new ExamAssemblyError(
      `${eligible.length} questions disponibles, ${n} nécessaires.`,
    );
  }
  const chosen = eligible.slice(0, n);
  const rest = eligible.slice(n);
  const target = format.totalPoints;
  if (target === undefined) return chosen.map((q) => q.id);

  let sum = chosen.reduce((s, q) => s + q.weight, 0);
  for (
    let step = 0;
    step < 20_000 && sum !== target && rest.length > 0;
    step++
  ) {
    const i = Math.floor(random() * n);
    const j = Math.floor(random() * rest.length);
    const a = chosen[i] as PoolQuestion;
    const b = rest[j] as PoolQuestion;
    const next = sum - a.weight + b.weight;
    if (Math.abs(target - next) < Math.abs(target - sum)) {
      chosen[i] = b;
      rest[j] = a;
      sum = next;
    }
  }
  if (sum !== target) {
    throw new ExamAssemblyError(
      `Impossible d'atteindre ${target} points avec ces questions.`,
    );
  }
  return chosen.map((q) => q.id);
}
