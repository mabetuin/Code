import { and, eq, inArray, or } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { connect } from "@/db/client";
import {
  contentItems,
  contentRuleRefs,
  contentVersions,
  editorialEvents,
  errorReports,
  reportSalts,
  ruleDefinitions,
  ruleVersions,
  rules,
  users,
} from "@/db/schema";
import { seedContent } from "@/db/seed-content";
import { getContent } from "@/domains/contenus/infra/contents-repository";
import { contentHash } from "@/domains/contenus/domain/versions";
import type { Grant } from "@/domains/editorial/domain/roles";
import { textUnits } from "@/domains/editorial/domain/texts";
import { buildXliff, parseXliff } from "@/domains/editorial/domain/xliff";
import {
  applyContentAction,
  editableTexts,
  itemHistory,
  itemState,
  restoreContentVersion,
  writeTexts,
  type Actor,
} from "@/domains/editorial/infra/contents-workflow";
import {
  answerReport,
  listReports,
  reportByToken,
  submitReport,
} from "@/domains/editorial/infra/reports-repository";
import {
  applyRuleAction,
  scheduleFromBackOffice,
} from "@/domains/editorial/infra/rules-workflow";
import {
  grantRole,
  grantsOf,
  listStaff,
  revokeRole,
} from "@/domains/editorial/infra/staff-repository";
import {
  exportXliff,
  importXliff,
} from "@/domains/editorial/infra/xliff-repository";
import {
  addDays,
  isoDateIn,
  PILOT_TIME_ZONE,
} from "@/domains/regles/domain/dates";

/**
 * Phase 6 exit condition: a full editorial cycle with each role. The test
 * works on its own rule and lesson, removed afterwards, so the shared
 * demonstration data of the other integration tests stays as loaded.
 */
const { db, close } = connect(inject("testDatabaseUrl"), 1);

const today = isoDateIn(PILOT_TIME_ZONE, new Date());
const RULE_KEY = "test.editorial_distance";
const SLUG = "editorial-test";
const EMAIL = (name: string) => `${name}@editorial.test`;

const frBody = {
  title: "Distance de test",
  summary: "Une leçon créée pour le test du back-office.",
  minutes: 3,
  sections: [
    {
      heading: "La distance",
      paragraphs: [
        "Gardez {{rule:test.editorial_distance}} derrière le véhicule.",
        "Plus en cas de pluie.",
      ],
    },
  ],
};
const enBody = {
  title: "Test distance",
  summary: "A lesson made for the back-office test.",
  minutes: 3,
  sections: [
    {
      heading: "The distance",
      paragraphs: [
        "Keep {{rule:test.editorial_distance}} behind the vehicle.",
        "More when it rains.",
      ],
    },
  ],
};

let ruleId = "";
let itemId = "";
const people: Record<
  | "admin"
  | "author"
  | "expert"
  | "translator"
  | "reviewer"
  | "translatorDe"
  | "dual",
  Actor
> = {} as never;

async function staff(
  email: string,
  grant: Grant,
  by: string | null,
): Promise<Actor> {
  const [row] = await db
    .insert(users)
    .values({
      email,
      residenceCountry: "fr",
      ageBand: "adult",
      parentalConsent: "not_required",
      locale: "fr",
    })
    .returning({ id: users.id });
  const id = (row as { id: string }).id;
  expect(await grantRole(db, { email, grant, grantedBy: by })).toEqual({
    ok: true,
  });
  return { id, grants: await grantsOf(db, id) };
}

beforeAll(async () => {
  await db
    .insert(ruleDefinitions)
    .values({ key: RULE_KEY, labels: { fr: "Distance de test" } });
  const [rule] = await db
    .insert(rules)
    .values({ countryCode: "fr", key: RULE_KEY, unit: "m" })
    .returning({ id: rules.id });
  ruleId = (rule as { id: string }).id;
  await db.insert(ruleVersions).values({
    ruleId,
    value: { kind: "number", value: 30 },
    sourceUrl: "https://example.test/scenario",
    sourceRef: "Scénario de test, pas une règle réelle",
    sourceConsultedAt: today,
    author: "test",
  });
  const [item] = await db
    .insert(contentItems)
    .values({
      kind: "lesson",
      scope: "country",
      countryCode: "fr",
      slug: SLUG,
      sourceLocale: "fr",
    })
    .returning({ id: contentItems.id });
  itemId = (item as { id: string }).id;
  await db.insert(contentVersions).values([
    { itemId, locale: "fr", number: 1, body: frBody, author: "test" },
    {
      itemId,
      locale: "en",
      number: 1,
      body: enBody,
      sourceHash: contentHash(frBody),
      author: "test",
    },
  ]);
  await db.insert(contentRuleRefs).values({ itemId, ruleId });
});

afterAll(async () => {
  await db
    .delete(editorialEvents)
    .where(
      or(
        eq(editorialEvents.itemId, itemId),
        eq(editorialEvents.ruleId, ruleId),
      ),
    );
  await db.delete(contentRuleRefs).where(eq(contentRuleRefs.itemId, itemId));
  await db.delete(contentVersions).where(eq(contentVersions.itemId, itemId));
  await db.delete(contentItems).where(eq(contentItems.id, itemId));
  await db.delete(ruleVersions).where(eq(ruleVersions.ruleId, ruleId));
  await db.delete(rules).where(eq(rules.id, ruleId));
  await db.delete(ruleDefinitions).where(eq(ruleDefinitions.key, RULE_KEY));
  await db.delete(errorReports);
  await db.delete(reportSalts);
  const ids = Object.values(people).map((p) => p.id);
  await db.delete(editorialEvents).where(inArray(editorialEvents.actorId, ids));
  await db.delete(users).where(inArray(users.id, ids));
  await close();
});

const state = async () => {
  const s = await itemState(db, itemId);
  if (!s) throw new Error("contenu de test introuvable");
  return s;
};
const latest = async (locale: string) => {
  const found = (await state()).locales.find(
    (l) => l.version.locale === locale,
  );
  if (!found) throw new Error(`pas de version ${locale}`);
  return found;
};
const textsOf = async (locale: string) =>
  Object.fromEntries(
    editableTexts(await state(), locale).map((t) => [t.path, t.text]),
  );
const act = (
  versionId: string,
  action: Parameters<typeof applyContentAction>[1]["action"],
  actor: Actor,
) => applyContentAction(db, { versionId, action, actor });

describe("roles by country and by language (F22)", () => {
  it("are granted by an administrator to existing accounts only", async () => {
    people.admin = await staff(
      EMAIL("admin"),
      { role: "admin", country: null, locale: null },
      null,
    );
    const by = people.admin.id;
    people.author = await staff(
      EMAIL("author.fr"),
      { role: "author", country: "fr", locale: null },
      by,
    );
    people.expert = await staff(
      EMAIL("expert.fr"),
      { role: "expert", country: "fr", locale: null },
      by,
    );
    people.translator = await staff(
      EMAIL("translator.en"),
      { role: "translator", country: null, locale: "en" },
      by,
    );
    people.reviewer = await staff(
      EMAIL("reviewer.en"),
      { role: "reviewer", country: null, locale: "en" },
      by,
    );
    people.translatorDe = await staff(
      EMAIL("translator.de"),
      { role: "translator", country: null, locale: "de" },
      by,
    );

    const author: Grant = { role: "author", country: "fr", locale: null };
    expect(
      await grantRole(db, {
        email: EMAIL("nobody"),
        grant: author,
        grantedBy: by,
      }),
    ).toEqual({ ok: false, reason: "unknown_account" });
    expect(
      await grantRole(db, {
        email: EMAIL("AUTHOR.fr"),
        grant: author,
        grantedBy: by,
      }),
    ).toEqual({ ok: false, reason: "duplicate" });
    expect(
      await grantRole(db, {
        email: EMAIL("author.fr"),
        grant: { role: "translator", country: null, locale: null },
        grantedBy: by,
      }),
    ).toEqual({ ok: false, reason: "locale_required" });
    const members = await listStaff(db);
    expect(
      members.find((m) => m.email === EMAIL("expert.fr"))?.grants,
    ).toMatchObject([{ role: "expert", country: "fr", locale: null }]);
  });

  it("never removes the last administrator", async () => {
    const admins = (await listStaff(db)).flatMap((m) =>
      m.grants.filter((g) => g.role === "admin"),
    );
    expect(admins).toHaveLength(1);
    expect(
      await revokeRole(db, {
        roleId: admins[0]?.id ?? "",
        revokedBy: people.admin.id,
      }),
    ).toEqual({ ok: false, reason: "last_admin" });
  });
});

describe("full cycle of a content with each role (phase 6 exit condition)", () => {
  let sourceV2 = "";

  it("lets the author write and submit, never validate", async () => {
    const texts = await textsOf("fr");
    texts.title = "Distance de test (révisé)";
    expect(
      await writeTexts(db, {
        itemId,
        locale: "fr",
        texts,
        actor: people.translator,
      }),
    ).toEqual({ ok: false, reason: "forbidden" });
    const written = await writeTexts(db, {
      itemId,
      locale: "fr",
      texts,
      actor: people.author,
    });
    expect(written).toMatchObject({ ok: true, number: 2 });
    sourceV2 = written.ok ? written.versionId : "";
    expect(
      await writeTexts(db, {
        itemId,
        locale: "fr",
        texts,
        actor: people.author,
      }),
    ).toEqual({ ok: false, reason: "unchanged" });
    expect(
      await writeTexts(db, {
        itemId,
        locale: "fr",
        texts: { ...texts, "sections.0.paragraphs.0": "Gardez 30 m." },
        actor: people.author,
      }),
    ).toEqual({ ok: false, reason: "rules_changed" });

    expect(await act(sourceV2, "approve", people.author)).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(await act(sourceV2, "submit", people.author)).toEqual({
      ok: true,
      to: "in_review",
    });
  });

  it("lets the country's expert validate and publish", async () => {
    expect(await act(sourceV2, "approve", people.expert)).toEqual({
      ok: true,
      to: "validated",
    });
    expect(await act(sourceV2, "publish", people.expert)).toEqual({
      ok: true,
      to: "published",
    });
  });

  it("marks the translation stale (F23) until the translator redoes it", async () => {
    const en = await latest("en");
    expect(en.context.stale).toBe(true);
    expect(await act(en.version.id, "submit", people.translator)).toEqual({
      ok: false,
      reason: "stale",
    });

    const texts = await textsOf("en");
    texts.title = "Test distance (revised)";
    const written = await writeTexts(db, {
      itemId,
      locale: "en",
      texts,
      actor: people.translator,
    });
    expect(written.ok).toBe(true);
    const versionId = written.ok ? written.versionId : "";
    expect((await latest("en")).context.stale).toBe(false);

    expect(await act(versionId, "submit", people.translator)).toMatchObject({
      ok: true,
    });
    expect(await act(versionId, "approve", people.expert)).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(await act(versionId, "approve", people.reviewer)).toEqual({
      ok: true,
      to: "reviewed",
    });
    // Rule 2: only the country's expert passes the translation to validated.
    expect(await act(versionId, "publish", people.expert)).toEqual({
      ok: false,
      reason: "invalid_transition",
    });
    expect(await act(versionId, "approve", people.reviewer)).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(await act(versionId, "approve", people.expert)).toEqual({
      ok: true,
      to: "validated",
    });
    expect(await act(versionId, "publish", people.reviewer)).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(await act(versionId, "publish", people.expert)).toEqual({
      ok: true,
      to: "published",
    });
  });

  it("serves the published versions in production, and nothing else", async () => {
    const where = { kind: "lesson" as const, countryCode: "fr", slug: SLUG };
    const fr = await getContent(db, where, "fr", "production");
    expect(fr?.body.title).toBe("Distance de test (révisé)");
    const en = await getContent(db, where, "en", "production");
    expect(en?.body.title).toBe("Test distance (revised)");
    expect(
      await getContent(
        db,
        { ...where, slug: "speed-limits" },
        "fr",
        "production",
      ),
    ).toBeNull();
  });

  it("restores an old version as a new draft and keeps the whole history (F24)", async () => {
    const [v1] = await db
      .select()
      .from(contentVersions)
      .where(
        and(
          eq(contentVersions.itemId, itemId),
          eq(contentVersions.locale, "fr"),
          eq(contentVersions.number, 1),
        ),
      );
    if (!v1) throw new Error("version 1 introuvable");
    expect(await act(v1.id, "submit", people.author)).toEqual({
      ok: false,
      reason: "not_latest",
    });
    expect(
      await restoreContentVersion(db, {
        versionId: v1.id,
        actor: people.author,
      }),
    ).toMatchObject({ ok: true, number: 3 });
    const restored = (await latest("fr")).version;
    expect(restored).toMatchObject({
      body: frBody,
      restoredFromId: v1.id,
      status: "draft",
    });
    // The published version stays online until the restored one is published.
    const fr = await getContent(
      db,
      { kind: "lesson", countryCode: "fr", slug: SLUG },
      "fr",
      "production",
    );
    expect(fr?.versionNumber).toBe(2);

    const history = await itemHistory(db, itemId);
    expect(history.map((e) => e.action).reverse()).toEqual([
      "content.edit",
      "content.submit",
      "content.approve",
      "content.publish",
      "content.edit",
      "content.submit",
      "content.approve",
      "content.approve",
      "content.publish",
      "content.restore",
    ]);
    expect(history.every((e) => e.actorId !== null)).toBe(true);
  });

  it("never lets anyone validate their own text", async () => {
    const texts = await textsOf("fr");
    texts.summary = "Résumé modifié par l'experte.";
    const written = await writeTexts(db, {
      itemId,
      locale: "fr",
      texts,
      actor: people.expert,
    });
    const versionId = written.ok ? written.versionId : "";
    expect(await act(versionId, "submit", people.expert)).toMatchObject({
      ok: true,
    });
    expect(await act(versionId, "approve", people.expert)).toEqual({
      ok: false,
      reason: "own_work",
    });
  });

  it("never lets the same person read and validate a translation (rule 2)", async () => {
    people.dual = await staff(
      EMAIL("dual"),
      { role: "reviewer", country: null, locale: "en" },
      people.admin.id,
    );
    await grantRole(db, {
      email: EMAIL("dual"),
      grant: { role: "expert", country: "fr", locale: null },
      grantedBy: people.admin.id,
    });
    people.dual = {
      ...people.dual,
      grants: await grantsOf(db, people.dual.id),
    };

    const texts = await textsOf("en");
    texts.summary = "Summary read twice.";
    const written = await writeTexts(db, {
      itemId,
      locale: "en",
      texts,
      actor: people.translator,
    });
    const versionId = written.ok ? written.versionId : "";
    await act(versionId, "submit", people.translator);
    expect(await act(versionId, "approve", people.dual)).toEqual({
      ok: true,
      to: "reviewed",
    });
    expect(await act(versionId, "approve", people.dual)).toEqual({
      ok: false,
      reason: "own_work",
    });
    expect(await act(versionId, "approve", people.expert)).toEqual({
      ok: true,
      to: "validated",
    });
    // The source's latest version is a draft (restored): the translation waits.
    expect(await act(versionId, "publish", people.expert)).toMatchObject({
      ok: false,
    });
  });

  it("is not overwritten when the demonstration files are loaded again", async () => {
    const before = (await state()).versions.length;
    await seedContent(db);
    expect((await state()).versions.length).toBe(before);
  });
});

describe("rules from the back-office (F20, F21, F22)", () => {
  const validFrom = addDays(today, 400);
  let versionId = "";

  it("schedules a dated draft and lists the contents it touches", async () => {
    const input = {
      key: RULE_KEY,
      validFrom,
      sourceUrl: "https://example.test/scenario",
      sourceRef: "Scénario de test, pas une règle réelle",
      sourceConsultedAt: today,
    };
    const result = await scheduleFromBackOffice(db, {
      ...input,
      country: "fr",
      value: { kind: "number", value: 50 },
      actor: people.author,
    });
    expect(result).toMatchObject({
      ok: true,
      affected: [{ itemId, kind: "lesson", slug: SLUG }],
      // The latest English version (validated, not published) goes back to
      // review; the published one is untouched and stays online.
      translationsSentToReview: 1,
    });
    versionId = result.ok ? result.versionId : "";
    expect((await latest("en")).version.status).toBe("to_review");
    const online = await getContent(
      db,
      { kind: "lesson", countryCode: "fr", slug: SLUG },
      "en",
      "production",
    );
    expect(online?.body.title).toBe("Test distance (revised)");
    expect(
      await scheduleFromBackOffice(db, {
        ...input,
        country: "de",
        value: null,
        actor: people.author,
      }),
    ).toEqual({ ok: false, reason: "forbidden" });
  });

  it("is validated by the expert only, never by its author", async () => {
    expect(
      await applyRuleAction(db, {
        versionId,
        action: "validate",
        actor: people.author,
      }),
    ).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(
      await applyRuleAction(db, {
        versionId,
        action: "validate",
        actor: people.expert,
      }),
    ).toEqual({
      ok: true,
      to: "validated",
    });
  });

  it("retires a scheduled change and reopens the previous version", async () => {
    expect(
      await applyRuleAction(db, {
        versionId,
        action: "retire",
        actor: people.expert,
      }),
    ).toEqual({
      ok: true,
      to: "retired",
    });
    const versions = await db
      .select()
      .from(ruleVersions)
      .where(eq(ruleVersions.ruleId, ruleId));
    expect(versions.find((v) => v.status === "draft")?.validTo).toBeNull();
    const events = await db
      .select()
      .from(editorialEvents)
      .where(eq(editorialEvents.ruleId, ruleId));
    expect(events.map((e) => e.action).sort()).toEqual([
      "rule.retire",
      "rule.schedule",
      "rule.validate",
    ]);
  });
});

describe("XLIFF 2.0 export and import", () => {
  it("round-trips a translation into a new draft, refusing what is wrong", async () => {
    const exported = await exportXliff(db, {
      scope: "fr",
      srcLang: "fr",
      trgLang: "de",
    });
    const doc = parseXliff(exported.xml);
    const lesson = doc.files.find((f) => f.original === `lesson/fr/${SLUG}`);
    if (!lesson) throw new Error("leçon absente de l'export");
    expect(lesson.units.map((u) => u.id)).toEqual(
      textUnits(frBody).map((u) => u.path),
    );
    expect(lesson.units.every((u) => u.target === null)).toBe(true);

    const filled = {
      ...lesson,
      units: lesson.units.map((u) => ({ ...u, target: `[de] ${u.source}` })),
    };
    const only = (file: typeof lesson) => buildXliff({ ...doc, files: [file] });
    const report = await importXliff(db, {
      xml: buildXliff({
        ...doc,
        files: [
          filled,
          {
            ...lesson,
            itemId: "00000000-0000-4000-8000-000000000000",
            original: "lesson/fr/unknown",
          },
        ],
      }),
      actor: people.translatorDe,
    });
    expect(report).toEqual({
      ok: true,
      trgLang: "de",
      lines: [
        { original: `lesson/fr/${SLUG}`, outcome: "imported", stale: false },
        {
          original: "lesson/fr/unknown",
          outcome: "skipped",
          reason: "contenu inconnu",
        },
      ],
    });
    const de = await latest("de");
    expect(de.version.status).toBe("draft");
    expect(de.context.stale).toBe(false);
    expect(textUnits(de.version.body)[0]?.text).toBe(
      `[de] ${lesson.units[0]?.source ?? ""}`,
    );

    const again = await importXliff(db, {
      xml: only(filled),
      actor: people.translatorDe,
    });
    expect(again.ok && again.lines[0]?.outcome).toBe("unchanged");

    const forbidden = await importXliff(db, {
      xml: only(filled),
      actor: people.translator,
    });
    expect(forbidden.ok && forbidden.lines[0]?.reason).toMatch(/rôle/);

    const incomplete = {
      ...lesson,
      units: lesson.units.map((u, i) => ({
        ...u,
        target: i === 0 ? null : "x",
      })),
    };
    const r1 = await importXliff(db, {
      xml: only(incomplete),
      actor: people.translatorDe,
    });
    expect(r1.ok && r1.lines[0]?.outcome).toBe("skipped");

    const noRule = {
      ...lesson,
      units: lesson.units.map((u) => ({
        ...u,
        target: u.source.includes("{{rule:")
          ? "Abstand halten."
          : `[de] ${u.source} !`,
      })),
    };
    const r2 = await importXliff(db, {
      xml: only(noRule),
      actor: people.translatorDe,
    });
    expect(r2.ok && r2.lines[0]?.reason).toMatch(/règles citées/);

    const old = {
      ...filled,
      sourceHash: "0".repeat(64),
      units: filled.units.map((u) => ({ ...u, target: `${u.target} ²` })),
    };
    const r3 = await importXliff(db, {
      xml: only(old),
      actor: people.translatorDe,
    });
    expect(r3.ok && r3.lines[0]).toMatchObject({
      outcome: "imported",
      stale: true,
    });
    expect((await latest("de")).context.stale).toBe(true);

    expect(
      await importXliff(db, {
        xml: '<xliff version="1.2"/>',
        actor: people.translatorDe,
      }),
    ).toEqual({
      ok: false,
      error: "Seul XLIFF 2.0 est accepté.",
    });
  });
});

describe("error reports from visitors (F25)", () => {
  const input = {
    pagePath: `/de/fr/lessons/${SLUG}`,
    category: "rule" as const,
    message: "La distance indiquée semble fausse.",
  };

  it("are followed with a token and limited per source", async () => {
    const tokens: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await submitReport(db, { ...input, address: "203.0.113.7" });
      expect(r.ok).toBe(true);
      if (r.ok) tokens.push(r.token);
    }
    expect(
      await submitReport(db, { ...input, address: "203.0.113.7" }),
    ).toEqual({
      ok: false,
      reason: "too_many",
    });
    expect(
      (await submitReport(db, { ...input, address: "198.51.100.2" })).ok,
    ).toBe(true);

    expect(await reportByToken(db, tokens[0] ?? "")).toMatchObject({
      status: "received",
      answer: null,
      message: input.message,
    });
    const stored = await db.select().from(errorReports);
    expect(stored.some((r) => JSON.stringify(r).includes("203.0.113.7"))).toBe(
      false,
    );
    expect(
      stored.every((r) => r.locale === "de" && r.countryCode === "fr"),
    ).toBe(true);
  });

  it("are answered by the country's staff and the answer is public", async () => {
    const [report] = await listReports(db, people.expert.grants);
    if (!report) throw new Error("aucun signalement listé");
    expect(
      await listReports(db, [{ role: "expert", country: "de", locale: null }]),
    ).toEqual([]);
    expect(await listReports(db, people.translator.grants)).toEqual([]);

    const answer = (status: "fixed", text: string, actor: Actor) =>
      answerReport(db, { reportId: report.id, status, answer: text, actor });
    expect(await answer("fixed", " ", people.expert)).toEqual({
      ok: false,
      reason: "answer_required",
    });
    expect(await answer("fixed", "Corrigé.", people.translator)).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(
      await answer("fixed", "Merci, c'est corrigé.", people.expert),
    ).toEqual({ ok: true });
  });

  it("forgets the source hash after a day", async () => {
    const later = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    expect(
      (await submitReport(db, { ...input, address: "203.0.113.7", now: later }))
        .ok,
    ).toBe(true);
    const stored = await db.select().from(errorReports);
    expect(stored.filter((r) => r.sourceHash !== null)).toHaveLength(1);
  });
});
