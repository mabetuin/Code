import { describe, expect, it } from "vitest";
import {
  ExamAssemblyError,
  assembleExam,
  seededRandom,
  type PoolQuestion,
} from "./assembly";
import type { ExamFormat } from "./format";

const pool = (
  n: number,
  type: PoolQuestion["type"],
  weights: number[] = [3],
): PoolQuestion[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${type}-${i}`,
    type,
    weight: weights[i % weights.length] as number,
  }));

const base: ExamFormat = {
  questionCount: 10,
  questionTypes: ["choice"],
  durationMinutes: null,
  pass: { type: "min_correct", min: 8 },
};

describe("assembleExam", () => {
  it("draws the required number of distinct questions of allowed types", () => {
    const ids = assembleExam(
      base,
      [...pool(15, "choice"), ...pool(10, "true_false")],
      seededRandom(1),
    );
    expect(ids).toHaveLength(10);
    expect(new Set(ids).size).toBe(10);
    expect(ids.every((id) => id.startsWith("choice"))).toBe(true);
  });

  it("is reproducible with the same seed and varies with another", () => {
    const p = pool(30, "choice");
    expect(assembleExam(base, p, seededRandom(7))).toEqual(
      assembleExam(base, p, seededRandom(7)),
    );
    expect(assembleExam(base, p, seededRandom(7))).not.toEqual(
      assembleExam(base, p, seededRandom(8)),
    );
  });

  it("refuses a pool too small for the format", () => {
    expect(() =>
      assembleExam(base, pool(9, "choice"), seededRandom(1)),
    ).toThrow(ExamAssemblyError);
  });

  it("reaches the exact total of points (Germany: 30 questions, 110 points)", () => {
    const de: ExamFormat = {
      ...base,
      questionCount: 30,
      totalPoints: 110,
      pass: {
        type: "max_penalty",
        max: 10,
        failIfWrong: { weight: 5, count: 2 },
      },
    };
    const p = pool(64, "choice", [2, 3, 4, 5, 4, 5, 3, 4]);
    for (const seed of [1, 2, 3, 42]) {
      const ids = assembleExam(de, p, seededRandom(seed));
      const sum = ids.reduce(
        (s, id) => s + (p.find((q) => q.id === id)?.weight ?? 0),
        0,
      );
      expect(ids).toHaveLength(30);
      expect(sum).toBe(110);
    }
  });

  it("says so when the points total cannot be reached", () => {
    const de: ExamFormat = {
      ...base,
      questionCount: 30,
      totalPoints: 110,
      pass: { type: "max_penalty", max: 10 },
    };
    expect(() =>
      assembleExam(de, pool(40, "choice", [2]), seededRandom(1)),
    ).toThrow(/110/);
  });
});
