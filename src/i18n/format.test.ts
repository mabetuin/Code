import { describe, expect, it } from "vitest";
import { formatDate, languageName, pickLabel, pickLocalized } from "./format";

describe("formatDate", () => {
  it("writes the calendar date in the display language", () => {
    expect(formatDate("2026-12-22", "fr")).toBe("22 décembre 2026");
    expect(formatDate("2026-12-22", "de")).toBe("22. Dezember 2026");
  });
});

describe("languageName", () => {
  it("names a language in the display language", () => {
    expect(languageName("en", "fr")).toBe("anglais");
    expect(languageName("en", "nl")).toBe("Engels");
  });
});

describe("pickLocalized", () => {
  it("tells which language the text is in", () => {
    expect(pickLocalized({ fr: "a", en: "b" }, "de")).toEqual({
      text: "b",
      lang: "en",
    });
    expect(pickLocalized({ nl: "c" }, "de")).toEqual({ text: "c", lang: "nl" });
    expect(pickLocalized(null, "de")).toBeNull();
  });
});

describe("pickLabel", () => {
  it("falls back to English, then to any label", () => {
    expect(pickLabel({ fr: "a", en: "b" }, "fr")).toBe("a");
    expect(pickLabel({ fr: "a", en: "b" }, "it")).toBe("b");
    expect(pickLabel({ de: "c" }, "it")).toBe("c");
    expect(pickLabel(null, "it")).toBeNull();
  });
});
