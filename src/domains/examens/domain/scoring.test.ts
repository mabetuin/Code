import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { examFormatSchema, maxErrorsAllowed, type ExamFormat } from "./format";
import { scoreExam, type Outcome } from "./scoring";

/** The five real formats, read from the content file the platform loads. */
const formats = Object.fromEntries(
  (
    parse(readFileSync("content/exam-formats.yaml", "utf8")) as {
      country: string;
      format: unknown;
    }[]
  ).map((f) => [f.country, examFormatSchema.parse(f.format)]),
) as Record<"fr" | "de" | "es" | "it" | "nl", ExamFormat>;

/** `wrong` wrong answers out of `total`, every question weighing `weight`. */
function outcomes(total: number, wrong: number, weight = 1): Outcome[] {
  return Array.from({ length: total }, (_, i) => ({
    correct: i >= wrong,
    weight,
  }));
}

describe("France: 40 questions, at least 35 right", () => {
  const f = formats.fr;
  it("passes with exactly 35 right", () => {
    expect(scoreExam(f, outcomes(40, 5)).passed).toBe(true);
  });
  it("passes with 36 right", () => {
    expect(scoreExam(f, outcomes(40, 4)).passed).toBe(true);
  });
  it("fails with 34 right, and says why", () => {
    const r = scoreExam(f, outcomes(40, 6));
    expect(r.passed).toBe(false);
    expect(r.reasons).toEqual([
      { type: "too_few_correct", correct: 34, min: 35 },
    ]);
  });
  it("counts unanswered questions as wrong (time over)", () => {
    // 34 answered, all right, 6 never reached: 34 right, 6 errors.
    expect(scoreExam(f, outcomes(34, 0))).toMatchObject({
      passed: false,
      correct: 34,
      errors: 6,
    });
    // 35 answered, all right, 5 never reached: exactly the pass mark.
    expect(scoreExam(f, outcomes(35, 0)).passed).toBe(true);
  });
});

describe("Netherlands: 50 questions, at least 44 right", () => {
  const f = formats.nl;
  it("passes with exactly 44 right", () => {
    expect(scoreExam(f, outcomes(50, 6)).passed).toBe(true);
  });
  it("passes with 45 right", () => {
    expect(scoreExam(f, outcomes(50, 5)).passed).toBe(true);
  });
  it("fails with 43 right", () => {
    expect(scoreExam(f, outcomes(50, 7))).toMatchObject({
      passed: false,
      reasons: [{ type: "too_few_correct", correct: 43, min: 44 }],
    });
  });
});

describe("Spain: 30 questions, errors at most 10 % rounded up", () => {
  const f = formats.es;
  it("allows 3 errors out of 30, 4 out of 35, 5 out of 50", () => {
    expect(maxErrorsAllowed(f)).toBe(3);
    expect(maxErrorsAllowed({ ...f, questionCount: 35 })).toBe(4);
    expect(maxErrorsAllowed({ ...f, questionCount: 50 })).toBe(5);
  });
  it("passes with exactly 3 errors", () => {
    expect(scoreExam(f, outcomes(30, 3)).passed).toBe(true);
  });
  it("passes with 2 errors", () => {
    expect(scoreExam(f, outcomes(30, 2)).passed).toBe(true);
  });
  it("fails with 4 errors", () => {
    expect(scoreExam(f, outcomes(30, 4))).toMatchObject({
      passed: false,
      reasons: [{ type: "too_many_errors", errors: 4, max: 3 }],
    });
  });
});

describe("Italy: 30 true/false questions, at most 3 errors", () => {
  const f = formats.it;
  it("passes with exactly 3 errors", () => {
    expect(scoreExam(f, outcomes(30, 3)).passed).toBe(true);
  });
  it("passes with 2 errors", () => {
    expect(scoreExam(f, outcomes(30, 2)).passed).toBe(true);
  });
  it("fails with 4 errors", () => {
    expect(scoreExam(f, outcomes(30, 4))).toMatchObject({
      passed: false,
      reasons: [{ type: "too_many_errors", errors: 4, max: 3 }],
    });
  });
});

describe("Germany: at most 10 penalty points, two wrong 5-point questions fail", () => {
  const f = formats.de;
  const exam = (wrongWeights: number[]): Outcome[] => [
    ...wrongWeights.map((weight) => ({ correct: false, weight })),
    ...Array.from({ length: 30 - wrongWeights.length }, () => ({
      correct: true,
      weight: 3,
    })),
  ];

  it("passes with exactly 10 points (4 + 3 + 3)", () => {
    expect(scoreExam(f, exam([4, 3, 3]))).toMatchObject({
      passed: true,
      penalty: 10,
    });
  });
  it("passes with 10 points including one 5-point question (5 + 3 + 2)", () => {
    expect(scoreExam(f, exam([5, 3, 2])).passed).toBe(true);
  });
  it("passes with 9 points", () => {
    expect(scoreExam(f, exam([5, 4])).passed).toBe(true);
  });
  it("fails with 11 points", () => {
    expect(scoreExam(f, exam([5, 4, 2]))).toMatchObject({
      passed: false,
      reasons: [{ type: "too_many_penalty_points", penalty: 11, max: 10 }],
    });
  });
  it("fails with only 10 points when they are two 5-point questions", () => {
    expect(scoreExam(f, exam([5, 5]))).toMatchObject({
      passed: false,
      penalty: 10,
      reasons: [{ type: "critical_questions_wrong", weight: 5, count: 2 }],
    });
  });
  it("reports both reasons when both apply", () => {
    expect(scoreExam(f, exam([5, 5, 2])).reasons).toHaveLength(2);
  });
});

describe("format validation", () => {
  it("refuses a penalty format without points", () => {
    expect(() =>
      examFormatSchema.parse({
        questionCount: 30,
        questionTypes: ["choice"],
        durationMinutes: null,
        pass: { type: "max_penalty", max: 10 },
      }),
    ).toThrow(/totalPoints/);
  });
  it("refuses a pass mark above the number of questions", () => {
    expect(() =>
      examFormatSchema.parse({
        questionCount: 40,
        questionTypes: ["choice"],
        durationMinutes: null,
        pass: { type: "min_correct", min: 41 },
      }),
    ).toThrow();
  });
});
