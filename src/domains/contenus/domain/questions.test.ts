import { describe, expect, it } from "vitest";
import { answerKeyOf, parseBody, ruleKeysOf, sameAnswerKey } from "./bodies";
import { THEMES, isTheme } from "./themes";

const choice = {
  type: "choice",
  stem: "Sur autoroute, quelle est la limite ?",
  choices: [
    { text: "{{rule:speed.motorway.default}}", correct: true },
    { text: "150 km/h", correct: false },
  ],
  explanation: "La règle générale.",
};

describe("question bodies", () => {
  it("accept choice and true/false questions", () => {
    expect(parseBody("question", choice).type).toBe("choice");
    expect(
      parseBody("question", {
        type: "true_false",
        statement: "Vrai ?",
        isTrue: true,
        explanation: "Oui.",
      }).type,
    ).toBe("true_false");
  });

  it("refuse a choice question without any right answer", () => {
    expect(() =>
      parseBody("question", {
        ...choice,
        choices: choice.choices.map((c) => ({ ...c, correct: false })),
      }),
    ).toThrow(/bonne réponse/);
  });

  it("collect the rules cited in stem, choices and explanation", () => {
    expect(ruleKeysOf("question", choice)).toEqual(["speed.motorway.default"]);
  });

  it("give the answer key and compare it across translations", () => {
    const fr = parseBody("question", choice);
    expect(answerKeyOf(fr)).toEqual({ type: "choice", correct: [0] });
    const swapped = parseBody("question", {
      ...choice,
      choices: [...choice.choices].reverse(),
    });
    expect(sameAnswerKey(fr, swapped)).toBe(false);
  });
});

describe("themes", () => {
  it("are the eight chapters of the common core", () => {
    expect(THEMES).toHaveLength(8);
    expect(isTheme("driver")).toBe(true);
    expect(isTheme("other")).toBe(false);
  });
});
