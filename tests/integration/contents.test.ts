import { and, eq } from "drizzle-orm";
import { afterAll, describe, expect, inject, it } from "vitest";
import { connect } from "@/db/client";
import { contentVersions } from "@/db/schema";
import { findItemId } from "@/db/seed-content";
import {
  addVersion,
  getContent,
  listContents,
  listSigns,
  restoreVersion,
  staleTranslations,
} from "@/domains/contenus/infra/contents-repository";
import { searchSigns } from "@/domains/contenus/domain/sign-search";

const { db, close } = connect(inject("testDatabaseUrl"), 1);
afterAll(() => close());

describe("serving contents", () => {
  it("falls back to English when the requested language is missing", async () => {
    const lesson = await getContent(
      db,
      { kind: "lesson", countryCode: "de", slug: "alcohol" },
      "it",
      "development",
    );
    expect(lesson?.locale).toBe("en");
    expect(lesson?.requestedLocale).toBe("it");
  });

  it("serves nothing unvalidated in production (rule 2)", async () => {
    expect(
      await getContent(
        db,
        { kind: "lesson", countryCode: null, slug: "fatigue" },
        "fr",
        "production",
      ),
    ).toBeNull();
    expect(
      await listContents(
        db,
        { kind: "lesson", countryCode: null },
        "fr",
        "production",
      ),
    ).toEqual([]);
  });

  it("lists the common core lessons in order", async () => {
    const list = await listContents(
      db,
      { kind: "lesson", countryCode: null },
      "fr",
      "development",
    );
    expect(list.map((l) => l.item.slug)).toEqual([
      "blind-spots",
      "fatigue",
      "reaction-distance",
    ]);
  });
});

describe("history and stale translations (F23, F24)", () => {
  it("flags a translation once its source text changes", async () => {
    const itemId = (await findItemId(db, "lesson", null, "fatigue")) as string;
    expect(await staleTranslations(db, itemId)).toEqual([]);

    const fr = await getContent(
      db,
      { kind: "lesson", countryCode: null, slug: "fatigue" },
      "fr",
      "development",
    );
    await addVersion(db, {
      itemId,
      locale: "fr",
      body: { ...fr?.body, summary: "Résumé modifié pour le test." },
      author: "test",
    });
    const stale = await staleTranslations(db, itemId);
    expect(stale.map((v) => v.locale)).toEqual(["en"]);
  });

  it("restores an older version as a new draft without losing history", async () => {
    const itemId = (await findItemId(db, "lesson", null, "fatigue")) as string;
    const restored = await restoreVersion(db, {
      itemId,
      locale: "fr",
      number: 1,
      author: "test",
    });
    expect(restored.number).toBe(3);
    expect(restored.status).toBe("draft");

    const all = await db
      .select()
      .from(contentVersions)
      .where(
        and(
          eq(contentVersions.itemId, itemId),
          eq(contentVersions.locale, "fr"),
        ),
      );
    expect(all.map((v) => v.number).sort()).toEqual([1, 2, 3]);
    expect(restored.body).toEqual(all.find((v) => v.number === 1)?.body);

    // The source is back to its original text: the translation is fresh again.
    expect(await staleTranslations(db, itemId)).toEqual([]);
  });
});

describe("signs (F09)", () => {
  it("are searchable by country with their official code", async () => {
    const signs = await listSigns(db, "de", "development");
    expect(signs).toHaveLength(6);
    const inSpain = searchSigns(signs, { country: "es" }).map((s) => s.slug);
    expect(inSpain).toEqual(["stop", "give-way", "speed-limit"]);
    expect(
      searchSigns(signs, { query: "Zeichen 206" }).map((s) => s.slug),
    ).toEqual(["stop"]);
    expect(searchSigns(signs, { country: "fr" })).toEqual([]);
  });
});
