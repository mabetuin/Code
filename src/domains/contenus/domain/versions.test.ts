import { describe, expect, it } from "vitest";
import {
  RestoreError,
  chooseLocale,
  contentHash,
  isStale,
  latestPerLocale,
  restoredVersion,
  servableVersion,
  translationsToReview,
  type Version,
} from "./versions";

const ver = (
  id: string,
  locale: string,
  number: number,
  status: Version["status"],
  body: unknown = { t: id },
  sourceHash: string | null = null,
): Version => ({ id, locale, number, status, body, sourceHash });

describe("servableVersion", () => {
  const versions = [
    ver("fr1", "fr", 1, "published"),
    ver("fr2", "fr", 2, "draft"),
    ver("en1", "en", 1, "archived"),
  ];

  it("serves only published content in production", () => {
    expect(servableVersion(versions, "fr", "production")?.id).toBe("fr1");
  });

  it("serves the newest non-archived version elsewhere (demo banner shown)", () => {
    expect(servableVersion(versions, "fr", "development")?.id).toBe("fr2");
    expect(servableVersion(versions, "fr", "recette")?.id).toBe("fr2");
  });

  it("never serves an archived version", () => {
    expect(servableVersion(versions, "en", "development")).toBeNull();
  });

  it("refuses unvalidated content in production even if nothing else exists", () => {
    expect(
      servableVersion([ver("d", "de", 1, "draft")], "de", "production"),
    ).toBeNull();
  });
});

describe("chooseLocale", () => {
  it("prefers the requested language, then English, then the source", () => {
    expect(chooseLocale(["fr", "en"], "fr", "fr")).toBe("fr");
    expect(chooseLocale(["de", "en"], "it", "de")).toBe("en");
    expect(chooseLocale(["nl"], "it", "nl")).toBe("nl");
    expect(chooseLocale([], "it", "nl")).toBeNull();
  });
});

describe("contentHash", () => {
  it("does not depend on key order", () => {
    expect(contentHash({ a: 1, b: [1, { c: 2, d: 3 }] })).toBe(
      contentHash({ b: [1, { d: 3, c: 2 }], a: 1 }),
    );
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
    expect(contentHash({ a: 1 })).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("isStale (F23)", () => {
  const source = { title: "Vitesse" };
  it("detects a translation made from an older source text", () => {
    const fresh = ver("en", "en", 1, "draft", {}, contentHash(source));
    const old = ver("en", "en", 1, "draft", {}, contentHash({ title: "Old" }));
    expect(isStale(fresh, source)).toBe(false);
    expect(isStale(old, source)).toBe(true);
  });

  it("treats a translation without recorded source as stale", () => {
    expect(isStale(ver("en", "en", 1, "draft"), source)).toBe(true);
  });
});

describe("latestPerLocale and translationsToReview (F21)", () => {
  const versions = [
    ver("fr1", "fr", 1, "draft"),
    ver("fr2", "fr", 2, "draft"),
    ver("en1", "en", 1, "draft"),
    ver("de1", "de", 1, "to_review"),
    ver("it1", "it", 1, "archived"),
  ];

  it("keeps the highest number per language", () => {
    const latest = latestPerLocale(versions);
    expect(latest.get("fr")?.id).toBe("fr2");
    expect(latest.size).toBe(4);
  });

  it("lists the translations to send back for review, never the source", () => {
    expect(translationsToReview(versions, "fr").map((v) => v.id)).toEqual([
      "en1",
    ]);
  });

  it("keeps a published translation online (phase 6)", () => {
    const withPublished = [...versions, ver("es1", "es", 1, "published")];
    expect(translationsToReview(withPublished, "fr").map((v) => v.id)).toEqual([
      "en1",
    ]);
  });
});

describe("restoredVersion (F24)", () => {
  const versions = [
    ver("fr1", "fr", 1, "published", { title: "Première" }),
    ver("fr2", "fr", 2, "draft", { title: "Deuxième" }),
  ];

  it("copies an older version into a new draft, keeping history intact", () => {
    expect(restoredVersion(versions, "fr", 1)).toEqual({
      locale: "fr",
      number: 3,
      status: "draft",
      body: { title: "Première" },
      restoredFromId: "fr1",
    });
  });

  it("refuses an unknown version", () => {
    expect(() => restoredVersion(versions, "fr", 9)).toThrow(RestoreError);
  });
});
