import { describe, expect, it } from "vitest";
import { TextsError, textUnits, withTexts } from "./texts";

const lesson = {
  title: "Priorités",
  summary: "Qui passe d'abord",
  minutes: 4,
  sections: [
    {
      heading: "À droite",
      paragraphs: ["Cédez le passage.", "Vitesse : {{rule:speed.urban}}."],
      illustration: { src: "/illustrations/x.svg", alt: "Un carrefour" },
    },
  ],
};

describe("text units of a body", () => {
  it("lists every human-readable string with a stable path", () => {
    expect(textUnits(lesson)).toEqual([
      { path: "title", text: "Priorités" },
      { path: "summary", text: "Qui passe d'abord" },
      { path: "sections.0.heading", text: "À droite" },
      { path: "sections.0.paragraphs.0", text: "Cédez le passage." },
      {
        path: "sections.0.paragraphs.1",
        text: "Vitesse : {{rule:speed.urban}}.",
      },
      { path: "sections.0.illustration.alt", text: "Un carrefour" },
    ]);
  });

  it("leaves out addresses, rule lists and identifiers", () => {
    const sheet = {
      title: "Fiche",
      ruleKeys: ["speed.urban"],
      authority: { name: "Ministère", url: "https://example.org" },
      type: "choice",
    };
    expect(textUnits(sheet).map((u) => u.path)).toEqual([
      "title",
      "authority.name",
    ]);
  });

  it("keeps the keys of a scene's choices as identifiers", () => {
    const scene = { choices: { brake: "Freiner" } };
    expect(textUnits(scene)).toEqual([
      { path: "choices.brake", text: "Freiner" },
    ]);
  });
});

describe("replacing texts", () => {
  it("keeps the structure, numbers and answers of the source", () => {
    const question = {
      type: "choice",
      stem: "Q ?",
      choices: [
        { text: "Oui", correct: true },
        { text: "Non", correct: false },
      ],
      explanation: "Parce que.",
    };
    const result = withTexts(question, {
      stem: "F?",
      "choices.0.text": "Ja",
      "choices.1.text": "Nein",
      explanation: "Weil.",
    });
    expect(result).toEqual({
      type: "choice",
      stem: "F?",
      choices: [
        { text: "Ja", correct: true },
        { text: "Nein", correct: false },
      ],
      explanation: "Weil.",
    });
    expect(question.stem).toBe("Q ?");
  });

  it("keeps the source text where no new text is given", () => {
    expect(withTexts(lesson, { title: "Vorfahrt" })).toMatchObject({
      title: "Vorfahrt",
      summary: "Qui passe d'abord",
    });
  });

  it("refuses a path that is not a text of the body", () => {
    expect(() => withTexts(lesson, { minutes: "5" })).toThrow(TextsError);
    expect(() => withTexts(lesson, { "sections.3.heading": "x" })).toThrow(
      TextsError,
    );
    expect(() =>
      withTexts(lesson, { "sections.0.illustration.src": "/x" }),
    ).toThrow(TextsError);
  });
});
