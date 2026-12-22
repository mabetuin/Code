import { describe, expect, it } from "vitest";
import { seededRandom } from "@/domains/examens/domain/assembly";
import { MASTERY_THRESHOLD, pickPlacement, proposePath } from "./placement";

const pool = ["traffic", "driver", "road", "users"].flatMap((theme) =>
  Array.from({ length: 8 }, (_, i) => ({ id: `${theme}-${i}`, theme })),
);

describe("pickPlacement (F02)", () => {
  it("draws 20 distinct questions spread evenly over the themes", () => {
    const ids = pickPlacement(pool, 20, seededRandom(3));
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
    const perTheme = ["traffic", "driver", "road", "users"].map(
      (t) => ids.filter((id) => id.startsWith(t)).length,
    );
    expect(perTheme).toEqual([5, 5, 5, 5]);
  });

  it("takes what exists when the pool is small", () => {
    expect(pickPlacement(pool.slice(0, 6), 20, seededRandom(1))).toHaveLength(
      6,
    );
  });
});

describe("proposePath (F02)", () => {
  it("puts themes below the mastery threshold first, weakest first, with the reason", () => {
    const path = proposePath([
      { theme: "traffic", correct: 5, total: 5 },
      { theme: "driver", correct: 2, total: 5 },
      { theme: "road", correct: 3, total: 5 },
      { theme: "users", correct: 4, total: 5 },
    ]);
    expect(MASTERY_THRESHOLD).toBe(0.8);
    expect(path.map((p) => [p.theme, p.toStudy])).toEqual([
      ["driver", true],
      ["road", true],
      ["users", false],
      ["traffic", false],
    ]);
    expect(path[0]?.ratio).toBeCloseTo(0.4);
  });
});
