import { describe, expect, it } from "vitest";
import { parseBody, ruleKeysOf, sameRuleRefs, textsOf } from "./bodies";

const lesson = {
  title: "Vitesse",
  summary: "Les limites en France.",
  minutes: 6,
  sections: [
    {
      heading: "En ville",
      paragraphs: ["La limite est {{rule:speed.urban.default}}."],
      illustration: { src: "/illustrations/blind-spots.svg", alt: "Schéma" },
    },
  ],
};

const sheet = {
  title: "France",
  intro: "L'essentiel.",
  ruleKeys: ["speed.motorway.default"],
  tips: ["Sous la pluie : {{rule:speed.motorway.wet}}."],
  authority: {
    name: "Sécurité routière",
    url: "https://www.securite-routiere.gouv.fr/",
  },
};

describe("parseBody", () => {
  it("accepts well-formed lessons, travel sheets and signs", () => {
    expect(parseBody("lesson", lesson)).toEqual(lesson);
    expect(parseBody("travel_sheet", sheet)).toEqual(sheet);
    expect(
      parseBody("sign", {
        name: "Stop",
        meaning: "Arrêt",
        keywords: ["arrêt"],
      }),
    ).toBeTruthy();
  });

  it("rejects a lesson without section or with a foreign illustration", () => {
    expect(() => parseBody("lesson", { ...lesson, sections: [] })).toThrow();
    expect(() =>
      parseBody("lesson", {
        ...lesson,
        sections: [
          {
            ...lesson.sections[0],
            illustration: { src: "https://x.y/a.png", alt: "" },
          },
        ],
      }),
    ).toThrow();
  });
});

describe("rule references", () => {
  it("are collected from texts and from the travel sheet rule list", () => {
    expect(ruleKeysOf("lesson", lesson)).toEqual(["speed.urban.default"]);
    expect(ruleKeysOf("travel_sheet", sheet)).toEqual([
      "speed.motorway.default",
      "speed.motorway.wet",
    ]);
  });

  it("must be the same in a translation as in the source", () => {
    const en = {
      ...lesson,
      sections: [
        {
          heading: "In town",
          paragraphs: ["Limit: {{rule:speed.urban.default}}."],
        },
      ],
    };
    const wrong = {
      ...lesson,
      sections: [{ heading: "In town", paragraphs: ["Limit: 50 km/h."] }],
    };
    expect(sameRuleRefs("lesson", lesson, en)).toBe(true);
    expect(sameRuleRefs("lesson", lesson, wrong)).toBe(false);
  });

  it("exposes every text for search", () => {
    expect(textsOf("lesson", lesson)).toContain("En ville");
  });
});
