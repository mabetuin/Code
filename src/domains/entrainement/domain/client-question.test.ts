import { describe, expect, it } from "vitest";
import { toClientQuestions, type QuestionSource } from "./client-question";

const q = (
  id: string,
  choices: { text: string; correct: boolean }[],
): QuestionSource => ({
  id,
  theme: "traffic",
  weight: 3,
  locale: "fr",
  lesson: null,
  body: {
    type: "choice",
    stem: "Limite ?",
    choices,
    explanation: "Voir {{rule:x}}.",
  },
});

describe("toClientQuestions", () => {
  const fill = (t: string) => t.replace("{{rule:x}}", "130\u00a0km/h");

  it("fills the rule values in and keeps the answer key", () => {
    const [out] = toClientQuestions(
      [
        q("a", [
          { text: "{{rule:x}}", correct: true },
          { text: "150 km/h", correct: false },
        ]),
      ],
      fill,
    );
    expect(out).toMatchObject({
      prompt: "Limite ?",
      choices: ["130\u00a0km/h", "150 km/h"],
      key: { type: "choice", correct: [0] },
      explanation: "Voir 130\u00a0km/h.",
    });
  });

  it("drops a question whose wrong choice now equals the right answer", () => {
    const out = toClientQuestions(
      [
        q("a", [
          { text: "{{rule:x}}", correct: true },
          { text: "130 km/h", correct: false },
        ]),
      ],
      fill,
    );
    expect(out).toEqual([]);
  });
});
