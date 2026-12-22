import { describe, expect, it } from "vitest";
import { hasAmbiguousChoices, isAnswerCorrect } from "./answers";

describe("isAnswerCorrect", () => {
  const multi = { type: "choice" as const, correct: [0, 2] };

  it("requires exactly the set of right choices, in any order", () => {
    expect(isAnswerCorrect(multi, { type: "choice", selected: [2, 0] })).toBe(
      true,
    );
    expect(isAnswerCorrect(multi, { type: "choice", selected: [0] })).toBe(
      false,
    );
    expect(
      isAnswerCorrect(multi, { type: "choice", selected: [0, 1, 2] }),
    ).toBe(false);
  });

  it("checks true/false statements", () => {
    const tf = { type: "true_false" as const, isTrue: false };
    expect(isAnswerCorrect(tf, { type: "true_false", value: false })).toBe(
      true,
    );
    expect(isAnswerCorrect(tf, { type: "true_false", value: true })).toBe(
      false,
    );
  });

  it("treats a missing answer as wrong", () => {
    expect(isAnswerCorrect(multi, null)).toBe(false);
    expect(isAnswerCorrect(multi, { type: "true_false", value: true })).toBe(
      false,
    );
  });
});

describe("hasAmbiguousChoices", () => {
  it("flags a wrong choice that reads exactly like a right one", () => {
    // e.g. after a rule change, a distractor "120 km/h" now equals the value in force.
    expect(
      hasAmbiguousChoices([
        { text: "120\u00a0km/h", correct: true },
        { text: "120 km/h", correct: false },
      ]),
    ).toBe(true);
    expect(
      hasAmbiguousChoices([
        { text: "130 km/h", correct: true },
        { text: "120 km/h", correct: false },
      ]),
    ).toBe(false);
  });
});
