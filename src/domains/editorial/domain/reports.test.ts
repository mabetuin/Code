import { describe, expect, it } from "vitest";
import {
  MAX_REPORTS_PER_HOUR,
  MAX_REPORTS_PER_SOURCE_PER_HOUR,
  canRespond,
  checkReportUpdate,
  rateDecision,
  reportInputSchema,
  scopeOfPage,
} from "./reports";

describe("error reports (F25)", () => {
  it("reads the country and language of the reported page", () => {
    expect(scopeOfPage("/de/fr/lessons/priorites")).toEqual({
      locale: "de",
      country: "fr",
    });
    expect(scopeOfPage("/fr/lessons/priorites")).toEqual({
      locale: "fr",
      country: null,
    });
    expect(scopeOfPage("/it/compare/fr/de")).toEqual({
      locale: "it",
      country: null,
    });
    expect(scopeOfPage("/nl")).toEqual({ locale: "nl", country: null });
  });

  it("accepts only a page of the site and a useful message", () => {
    const ok = {
      pagePath: "/fr/fr/exam",
      category: "rule",
      message: "La vitesse est fausse.",
    };
    expect(reportInputSchema.safeParse(ok).success).toBe(true);
    expect(
      reportInputSchema.safeParse({ ...ok, pagePath: "https://evil.example" })
        .success,
    ).toBe(false);
    expect(
      reportInputSchema.safeParse({ ...ok, pagePath: "/xx/fr" }).success,
    ).toBe(false);
    expect(
      reportInputSchema.safeParse({ ...ok, message: "court" }).success,
    ).toBe(false);
    expect(
      reportInputSchema.safeParse({ ...ok, message: "x".repeat(2001) }).success,
    ).toBe(false);
    expect(
      reportInputSchema.safeParse({ ...ok, website: "spam" }).success,
    ).toBe(false);
  });

  it("limits the rate per source and overall", () => {
    expect(rateDecision({ fromSource: 0, total: 0 })).toBe("ok");
    expect(
      rateDecision({ fromSource: MAX_REPORTS_PER_SOURCE_PER_HOUR, total: 10 }),
    ).toBe("too_many");
    expect(rateDecision({ fromSource: 0, total: MAX_REPORTS_PER_HOUR })).toBe(
      "busy",
    );
  });

  it("is answered by an author or expert of the country", () => {
    const fr = [{ role: "expert" as const, country: "fr", locale: null }];
    expect(canRespond(fr, "fr")).toBe(true);
    expect(canRespond(fr, null)).toBe(false);
    expect(
      canRespond(
        [{ role: "author" as const, country: "eu", locale: null }],
        null,
      ),
    ).toBe(true);
    expect(
      canRespond(
        [{ role: "admin" as const, country: null, locale: null }],
        "fr",
      ),
    ).toBe(false);
  });

  it("needs a public answer to close a report", () => {
    expect(checkReportUpdate("received", "in_progress", "")).toBeNull();
    expect(checkReportUpdate("received", "fixed", "")).toBe("answer_required");
    expect(
      checkReportUpdate("in_progress", "rejected", "Hors sujet."),
    ).toBeNull();
    expect(checkReportUpdate("fixed", "received", "x")).toBe(
      "invalid_transition",
    );
  });
});
