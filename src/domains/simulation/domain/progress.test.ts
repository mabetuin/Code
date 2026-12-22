import { describe, expect, it } from "vitest";
import {
  LEVEL_POINTS,
  badges,
  levelOf,
  mapStages,
  masteryByTheme,
  points,
  type ProgressEntry,
} from "./progress";

const entry = (
  theme: string,
  correct: boolean,
  date = "2026-12-22",
  itemId = `${theme}-${Math.random()}`,
  source: ProgressEntry["source"] = "practice",
): ProgressEntry => ({
  itemId,
  theme,
  correct,
  date,
  source,
});

const many = (theme: string, right: number, wrong: number) => [
  ...Array.from({ length: wrong }, () => entry(theme, false)),
  ...Array.from({ length: right }, () => entry(theme, true)),
];

describe("masteryByTheme", () => {
  it("is the share of right answers among the last 10 answers of the theme", () => {
    const m = masteryByTheme([
      ...many("traffic", 8, 2),
      ...many("traffic", 2, 0),
    ]);
    expect(m.traffic).toEqual({ ratio: 1, answered: 10 });
  });

  it("is unknown below 5 answers", () => {
    expect(masteryByTheme(many("road", 4, 0)).road).toEqual({
      ratio: null,
      answered: 4,
    });
  });
});

describe("mapStages (F31)", () => {
  it("opens the first stage, then each next one at 80 % mastery of the previous", () => {
    const stages = mapStages(
      ["traffic", "driver", "road"],
      masteryByTheme([...many("traffic", 8, 2), ...many("driver", 7, 3)]),
    );
    expect(stages.map((s) => s.state)).toEqual(["mastered", "open", "locked"]);
  });
});

describe("points and levels (F32)", () => {
  it("reward right answers once per item and per day, and each active day", () => {
    const e = [
      entry("traffic", true, "2026-12-20", "q1"),
      entry("traffic", true, "2026-12-20", "q1"), // same day, same item: no extra points
      entry("traffic", true, "2026-12-21", "q1"),
      entry("traffic", false, "2026-12-21", "q2"),
    ];
    // 3 right answers would be 30, but one is a same-day repeat: 20 + 2 active days × 20.
    expect(points(e)).toBe(60);
  });

  it("never reward a mock exam (rule 6) nor speed: only mastery and regularity count", () => {
    expect(points([entry("traffic", true, "2026-12-20", "q1", "exam")])).toBe(
      0,
    );
  });

  it("never punish an absence", () => {
    const withGap = [
      entry("road", true, "2026-12-01", "a"),
      entry("road", true, "2026-12-20", "b"),
    ];
    const together = [
      entry("road", true, "2026-12-01", "a"),
      entry("road", true, "2026-12-02", "b"),
    ];
    expect(points(withGap)).toBe(points(together));
  });

  it("turn points into levels", () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, next: LEVEL_POINTS });
    expect(levelOf(LEVEL_POINTS * 2 + 5)).toEqual({
      level: 3,
      into: 5,
      next: LEVEL_POINTS,
    });
  });
});

describe("badges (F32)", () => {
  it("are earned by mastering a theme and by practising on several days", () => {
    const days = ["2026-12-01", "2026-12-05", "2026-12-20"].map((d, i) =>
      entry("users", true, d, `x${i}`),
    );
    const earned = badges(
      [...many("users", 10, 0), ...days],
      masteryByTheme(many("users", 10, 0)),
    );
    expect(earned).toEqual(["theme:users", "days:3"]);
  });
});
