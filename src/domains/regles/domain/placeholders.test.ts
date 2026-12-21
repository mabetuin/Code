import { describe, expect, it } from "vitest";
import { extractRuleKeys, splitRuleRefs } from "./placeholders";

describe("extractRuleKeys", () => {
  it("lists each referenced rule once, in order", () => {
    const text =
      "En ville {{rule:speed.urban.default}}, sur autoroute {{rule:speed.motorway.default}} ou {{rule:speed.urban.default}}.";
    expect(extractRuleKeys([text])).toEqual([
      "speed.urban.default",
      "speed.motorway.default",
    ]);
  });

  it("finds nothing in plain text", () => {
    expect(extractRuleKeys(["Aucune règle ici."])).toEqual([]);
  });
});

describe("splitRuleRefs", () => {
  it("splits text and rule references for rendering", () => {
    expect(
      splitRuleRefs("Limite : {{rule:speed.urban.default}} en ville."),
    ).toEqual([
      { type: "text", text: "Limite : " },
      { type: "rule", key: "speed.urban.default" },
      { type: "text", text: " en ville." },
    ]);
  });

  it("returns the text unchanged when there is no reference", () => {
    expect(splitRuleRefs("Texte")).toEqual([{ type: "text", text: "Texte" }]);
  });
});
