import { describe, expect, it } from "vitest";
import { alternatesFor, localizedPath } from "./alternates";

describe("localizedPath", () => {
  it("prefixes the locale, without trailing slash for the home page", () => {
    expect(localizedPath("de", "/")).toBe("/de");
    expect(localizedPath("de", "/fr")).toBe("/de/fr");
  });
});

describe("alternatesFor", () => {
  it("gives a canonical URL and one hreflang per locale plus x-default", () => {
    const result = alternatesFor("it", "/nl");
    expect(result.canonical).toBe("/it/nl");
    expect(result.languages).toEqual({
      fr: "/fr/nl",
      en: "/en/nl",
      de: "/de/nl",
      es: "/es/nl",
      it: "/it/nl",
      nl: "/nl/nl",
      "x-default": "/en/nl",
    });
  });
});
