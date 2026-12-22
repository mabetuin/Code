import { eq } from "drizzle-orm";
import { afterAll, describe, expect, inject, it } from "vitest";
import { connect } from "@/db/client";
import { contentVersions } from "@/db/schema";
import { findItemId } from "@/db/seed-content";
import {
  addDays,
  isoDateIn,
  PILOT_TIME_ZONE,
} from "@/domains/regles/domain/dates";
import {
  loadRulesInForce,
  scheduleRuleChange,
} from "@/domains/regles/infra/rules-repository";
import { getContent } from "@/domains/contenus/infra/contents-repository";
import { splitRuleRefs } from "@/domains/regles/domain/placeholders";
import { formatRuleValue } from "@/domains/regles/domain/values";

const { db, close } = connect(inject("testDatabaseUrl"), 1);
afterAll(() => close());

const words = {
  none: "aucune",
  prohibited: "interdit",
  unknown: "à confirmer",
};

/** Renders a lesson paragraph as a reader would see it on a given date. */
async function renderParagraph(
  date: string,
  section: number,
  paragraph: number,
) {
  const lesson = await getContent(
    db,
    { kind: "lesson", countryCode: "fr", slug: "speed-limits" },
    "fr",
    "development",
  );
  const text = lesson?.body.sections[section]?.paragraphs[paragraph] ?? "";
  const rules = await loadRulesInForce(db, "fr", date, "preview");
  return splitRuleRefs(text)
    .map((s) => {
      if (s.type === "text") return s.text;
      const rule = rules.find((r) => r.key === s.key);
      return rule
        ? formatRuleValue(rule.value, rule.unit, "fr", words)
        : words.unknown;
    })
    .join("");
}

describe("phase 2 exit condition: a dated rule change updates the linked contents", () => {
  const today = isoDateIn(PILOT_TIME_ZONE, new Date());
  const changeDate = addDays(today, 30);

  it("schedules the change, lists the contents and sends translations to review", async () => {
    const before = await renderParagraph(today, 2, 0);
    expect(before).toContain("130\u00a0km/h");

    const result = await scheduleRuleChange(db, {
      countryCode: "fr",
      key: "speed.motorway.default",
      value: { kind: "number", value: 120 },
      validFrom: changeDate,
      sourceUrl: "https://example.test/scenario-de-test",
      sourceRef: "Scénario de test, pas une règle réelle",
      sourceConsultedAt: today,
      author: "test",
    });

    // Every content citing the rule is listed: lesson, travel sheet, the
    // questions that use the value (as answer or as wrong choice) and the
    // motorway scene (phase 4).
    expect(
      result.affected.map((a) => `${a.kind}:${a.countryCode}/${a.slug}`),
    ).toEqual([
      "lesson:fr/speed-limits",
      "travel_sheet:fr/travel",
      "question:fr/divided-road",
      "question:fr/motorway-limit",
      "question:fr/motorway-rain",
      "question:fr/novice-motorway",
      "scene:fr/motorway-rain",
    ]);

    // Their English translations (one per content) go back to "to review";
    // the French sources do not.
    expect(result.translationsSentToReview).toBe(7);
    const lessonId = await findItemId(db, "lesson", "fr", "speed-limits");
    const versions = await db
      .select()
      .from(contentVersions)
      .where(eq(contentVersions.itemId, lessonId as string));
    expect(versions.find((v) => v.locale === "en")?.status).toBe("to_review");
    expect(versions.find((v) => v.locale === "fr")?.status).toBe("draft");

    // Contents in other countries are untouched.
    const deId = await findItemId(db, "lesson", "de", "speed-limits");
    const de = await db
      .select()
      .from(contentVersions)
      .where(eq(contentVersions.itemId, deId as string));
    expect(de.every((v) => v.status === "draft")).toBe(true);
  });

  it("keeps the old value until the start date, then switches by itself", async () => {
    expect(await renderParagraph(addDays(changeDate, -1), 2, 0)).toContain(
      "130\u00a0km/h",
    );
    expect(await renderParagraph(changeDate, 2, 0)).toContain("120\u00a0km/h");
  });

  it("announces the scheduled change alongside the current value", async () => {
    const rules = await loadRulesInForce(db, "fr", today, "preview");
    const motorway = rules.find((r) => r.key === "speed.motorway.default");
    expect(motorway?.value).toEqual({ kind: "number", value: 130 });
    expect(motorway?.upcoming).toEqual({
      value: { kind: "number", value: 120 },
      validFrom: changeDate,
    });
  });

  it("shows no draft rule in production mode", async () => {
    expect(await loadRulesInForce(db, "fr", today, "production")).toEqual([]);
  });

  it("refuses a second change that would overlap the scheduled one", async () => {
    await expect(
      scheduleRuleChange(db, {
        countryCode: "fr",
        key: "speed.motorway.default",
        value: { kind: "number", value: 110 },
        validFrom: addDays(today, 10),
        sourceUrl: "https://example.test/x",
        sourceRef: "test",
        sourceConsultedAt: today,
        author: "test",
      }),
    ).rejects.toThrow(/déjà programmée/);
  });
});
