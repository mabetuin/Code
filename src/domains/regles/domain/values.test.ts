import { describe, expect, it } from "vitest";
import { formatRuleValue, parseRuleValue, sameValue } from "./values";

const words = {
  none: "pas de limite générale",
  prohibited: "interdit",
  unknown: "valeur à confirmer",
};

describe("parseRuleValue", () => {
  it("accepts the three value kinds and null", () => {
    expect(parseRuleValue({ kind: "number", value: 50 })).toEqual({
      kind: "number",
      value: 50,
    });
    expect(parseRuleValue({ kind: "none" })).toEqual({ kind: "none" });
    expect(parseRuleValue({ kind: "prohibited" })).toEqual({
      kind: "prohibited",
    });
    expect(parseRuleValue(null)).toBeNull();
  });

  it("rejects anything else", () => {
    expect(() => parseRuleValue({ kind: "number", value: "50" })).toThrow();
    expect(() => parseRuleValue(50)).toThrow();
  });
});

describe("formatRuleValue", () => {
  it("formats numbers for the display language, with the unit", () => {
    expect(
      formatRuleValue({ kind: "number", value: 0.5 }, "g/L", "fr", words),
    ).toBe("0,5\u00a0g/L");
    expect(
      formatRuleValue({ kind: "number", value: 0.5 }, "g/L", "en", words),
    ).toBe("0.5\u00a0g/L");
    expect(
      formatRuleValue({ kind: "number", value: 130 }, "km/h", "de", words),
    ).toBe("130\u00a0km/h");
  });

  it("uses words for absence of limit, ban and unknown value", () => {
    expect(formatRuleValue({ kind: "none" }, "km/h", "fr", words)).toBe(
      words.none,
    );
    expect(formatRuleValue({ kind: "prohibited" }, null, "fr", words)).toBe(
      words.prohibited,
    );
    expect(formatRuleValue(null, "km/h", "fr", words)).toBe(words.unknown);
  });
});

describe("sameValue", () => {
  it("compares kinds, numbers and units", () => {
    const n50 = { kind: "number", value: 50 } as const;
    expect(sameValue(n50, "km/h", n50, "km/h")).toBe(true);
    expect(sameValue(n50, "km/h", { kind: "number", value: 30 }, "km/h")).toBe(
      false,
    );
    expect(sameValue({ kind: "none" }, null, { kind: "none" }, null)).toBe(
      true,
    );
  });

  it("treats mg/ml and g/L as the same unit, other units as not comparable", () => {
    const v = { kind: "number", value: 0.5 } as const;
    expect(sameValue(v, "g/L", v, "mg/ml")).toBe(true);
    expect(sameValue(v, "g/L", v, "‰")).toBeNull();
  });

  it("cannot compare an unknown value", () => {
    expect(sameValue(null, "km/h", { kind: "number", value: 50 }, "km/h")).toBe(
      null,
    );
  });
});
