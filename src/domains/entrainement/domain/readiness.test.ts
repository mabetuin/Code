import { describe, expect, it } from "vitest";
import { READY_EXAMS, readiness } from "./readiness";

const themes = ["a", "b", "c", "d"] as const;
const all = (ratio: number) =>
  Object.fromEntries(themes.map((t) => [t, { ratio, answered: 10 }]));
const passed = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    at: i,
    date: "2026-12-20",
    passed: true,
  }));

describe("readiness", () => {
  it("averages theme mastery, a theme not yet measured counting zero", () => {
    const r = readiness(
      themes,
      {
        a: { ratio: 1, answered: 10 },
        b: { ratio: 0.5, answered: 6 },
        c: { ratio: null, answered: 3 },
      },
      [],
    );
    expect(r.percent).toBe(38); // (100 + 50 + 0 + 0) / 4 = 37.5
    expect(r.themesMastered).toBe(1);
    expect(r.ready).toBe(false);
  });

  it("is ready when every theme reaches 80 % and the last three exams passed", () => {
    expect(readiness(themes, all(0.8), passed(READY_EXAMS)).ready).toBe(true);
  });

  it("is not ready with one theme below 80 %", () => {
    const mastery = { ...all(0.9), d: { ratio: 0.7, answered: 10 } };
    expect(readiness(themes, mastery, passed(3)).ready).toBe(false);
  });

  it("is not ready with fewer than three exams or a recent failure", () => {
    expect(readiness(themes, all(1), passed(2)).ready).toBe(false);
    const exams = [...passed(3), { at: 9, date: "2026-12-21", passed: false }];
    const r = readiness(themes, all(1), exams);
    expect(r.examsPassed).toBe(2);
    expect(r.ready).toBe(false);
  });

  it("counts only the last three exams", () => {
    const exams = [{ at: -1, date: "2026-12-19", passed: false }, ...passed(3)];
    expect(readiness(themes, all(1), exams).ready).toBe(true);
  });
});
