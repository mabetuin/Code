import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { and, eq, isNull, sql } from "drizzle-orm";
import { parse as parseYaml } from "yaml";
import type { z } from "zod";
import {
  parseBody,
  ruleKeysOf,
  sameAnswerKey,
  sameRuleRefs,
  type ContentKind,
  type QuestionBody,
  type SceneBody,
} from "@/domains/contenus/domain/bodies";
import {
  contentHash,
  latestPerLocale,
} from "@/domains/contenus/domain/versions";
import type { Database } from "./client";
import {
  consentAgesFile,
  contentFile,
  countryRulesFile,
  examFormatsFile,
  questionsFile,
  ruleDefinitionsFile,
  sceneFile,
  signsFile,
} from "./content-files";
import {
  consentAges,
  contentItems,
  contentRuleRefs,
  contentVersions,
  examFormats,
  questions,
  ruleDefinitions,
  ruleVersions,
  rules,
  scenes,
  signCountries,
  signs,
} from "./schema";

type Counts = {
  definitions: number;
  rules: number;
  contents: number;
  signs: number;
  questions: number;
  examFormats: number;
  scenes: number;
  consentAges: number;
  newVersions: number;
};

async function readYaml<T>(file: string, schema: z.ZodType<T>): Promise<T> {
  const raw = parseYaml(await readFile(file, "utf8")) as unknown;
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new Error(`${file} : contenu invalide\n${result.error.message}`);
  }
  return result.data;
}

async function yamlFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith(".yaml"))
    .map((e) => path.join(e.parentPath, e.name))
    .sort();
}

/** Upserts an item, then adds a version for each language whose text changed. */
async function upsertTexts(
  db: Database,
  item: {
    kind: ContentKind;
    countryCode: string | null;
    slug: string;
    sourceLocale: string;
    position: number;
    theme?: string | null;
  },
  texts: Partial<Record<string, unknown>>,
  author: string,
  file: string,
): Promise<{ itemId: string; created: number; ruleKeys: string[] }> {
  const where = `${file} (${item.slug})`;
  const source = texts[item.sourceLocale];
  if (source === undefined)
    throw new Error(`${where} : texte source ${item.sourceLocale} absent`);
  const sourceBody = parseBody(item.kind, source);
  for (const [locale, body] of Object.entries(texts)) {
    const parsed = parseBody(item.kind, body);
    if (locale === item.sourceLocale) continue;
    if (!sameRuleRefs(item.kind, sourceBody, parsed)) {
      throw new Error(
        `${where} : la traduction ${locale} ne cite pas les mêmes règles que la source`,
      );
    }
    if (
      item.kind === "question" &&
      !sameAnswerKey(sourceBody as QuestionBody, parsed as QuestionBody)
    ) {
      throw new Error(
        `${where} : la traduction ${locale} n'a pas les mêmes bonnes réponses que la source`,
      );
    }
  }

  const [row] = await db
    .insert(contentItems)
    .values({ ...item, scope: item.countryCode ? "country" : "common" })
    .onConflictDoUpdate({
      target: [contentItems.kind, contentItems.countryCode, contentItems.slug],
      set: {
        position: item.position,
        sourceLocale: item.sourceLocale,
        theme: item.theme ?? null,
        updatedAt: sql`now()`,
      },
    })
    .returning({ id: contentItems.id });
  const itemId = (row as { id: string }).id;

  const existing = await db
    .select()
    .from(contentVersions)
    .where(eq(contentVersions.itemId, itemId));
  const latest = latestPerLocale(existing);
  const sourceHash = contentHash(sourceBody);
  let created = 0;
  for (const [locale, body] of Object.entries(texts)) {
    const parsed = parseBody(item.kind, body);
    const isSource = locale === item.sourceLocale;
    const current = latest.get(locale);
    // Once a language has been worked on in the back-office, the database is
    // its reference: reloading the file must not stack an older text on top.
    // The "back-office" mark stays when the editor's account is deleted.
    if (
      existing.some((v) => v.locale === locale && v.author === "back-office")
    ) {
      continue;
    }
    const unchanged =
      current &&
      contentHash(current.body) === contentHash(parsed) &&
      (isSource || current.sourceHash === sourceHash);
    if (unchanged) continue;
    await db.insert(contentVersions).values({
      itemId,
      locale,
      number: (current?.number ?? 0) + 1,
      body: parsed,
      sourceHash: isSource ? null : sourceHash,
      author,
    });
    created += 1;
  }
  return { itemId, created, ruleKeys: ruleKeysOf(item.kind, sourceBody) };
}

async function linkRules(
  db: Database,
  itemId: string,
  countryCode: string | null,
  keys: string[],
  file: string,
) {
  await db.delete(contentRuleRefs).where(eq(contentRuleRefs.itemId, itemId));
  if (keys.length === 0) return;
  if (!countryCode) {
    throw new Error(
      `${file} : le tronc commun ne cite jamais une règle nationale (${keys.join(", ")})`,
    );
  }
  for (const key of keys) {
    const [rule] = await db
      .select({ id: rules.id })
      .from(rules)
      .where(and(eq(rules.countryCode, countryCode), eq(rules.key, key)));
    if (!rule)
      throw new Error(`${file} : règle ${countryCode} « ${key} » inconnue`);
    await db.insert(contentRuleRefs).values({ itemId, ruleId: rule.id });
  }
}

/**
 * Loads the demonstration content of `content/`. Rerunnable: rules already
 * present keep their history (they are managed in the database afterwards),
 * texts get a new version only when they changed.
 */
export async function seedContent(
  db: Database,
  dir = "content",
): Promise<Counts> {
  const counts: Counts = {
    definitions: 0,
    rules: 0,
    contents: 0,
    signs: 0,
    questions: 0,
    examFormats: 0,
    scenes: 0,
    consentAges: 0,
    newVersions: 0,
  };

  const definitions = await readYaml(
    path.join(dir, "rule-definitions.yaml"),
    ruleDefinitionsFile,
  );
  for (const [position, def] of definitions.entries()) {
    await db
      .insert(ruleDefinitions)
      .values({ key: def.key, labels: def.labels, position })
      .onConflictDoUpdate({
        target: ruleDefinitions.key,
        set: { labels: def.labels, position, updatedAt: sql`now()` },
      });
    counts.definitions += 1;
  }

  for (const file of await yamlFiles(path.join(dir, "rules"))) {
    const data = await readYaml(file, countryRulesFile);
    for (const rule of data.rules) {
      const [row] = await db
        .insert(rules)
        .values({ countryCode: data.country, key: rule.key, unit: rule.unit })
        .onConflictDoUpdate({
          target: [rules.countryCode, rules.key],
          set: { unit: rule.unit, updatedAt: sql`now()` },
        })
        .returning({ id: rules.id });
      const ruleId = (row as { id: string }).id;
      const [hasVersions] = await db
        .select({ id: ruleVersions.id })
        .from(ruleVersions)
        .where(eq(ruleVersions.ruleId, ruleId))
        .limit(1);
      if (!hasVersions) {
        await db.insert(ruleVersions).values(
          rule.versions.map((v) => ({
            ruleId,
            value: v.value,
            note: v.note ?? null,
            sourceUrl: v.sourceUrl,
            sourceRef: v.sourceRef,
            sourceConsultedAt: v.sourceConsultedAt,
            validFrom: v.validFrom,
            validTo: v.validTo,
            status: "draft" as const,
            author: `seed:${path.relative(dir, file)}`,
          })),
        );
      }
      counts.rules += 1;
    }
  }

  for (const sub of ["lessons", "travel"]) {
    for (const file of await yamlFiles(path.join(dir, sub))) {
      const data = await readYaml(file, contentFile);
      const { itemId, created, ruleKeys } = await upsertTexts(
        db,
        {
          kind: data.kind,
          countryCode: data.country,
          slug: data.slug,
          sourceLocale: data.sourceLocale,
          position: data.position,
          theme: data.theme ?? null,
        },
        data.texts,
        `seed:${path.relative(dir, file)}`,
        file,
      );
      await linkRules(db, itemId, data.country, ruleKeys, file);
      counts.contents += 1;
      counts.newVersions += created;
    }
  }

  for (const file of await yamlFiles(path.join(dir, "questions"))) {
    const data = await readYaml(file, questionsFile);
    for (const [position, q] of data.questions.entries()) {
      const { itemId, created, ruleKeys } = await upsertTexts(
        db,
        {
          kind: "question",
          countryCode: data.country,
          slug: q.slug,
          sourceLocale: data.sourceLocale,
          position,
          theme: q.theme,
        },
        q.texts,
        `seed:${path.relative(dir, file)}`,
        file,
      );
      const cited = [...new Set([...ruleKeys, ...q.relatedRules])];
      // Non-negotiable rule 1: a national question rests on a rule or an official text.
      if (data.country && cited.length === 0 && q.sources.length === 0) {
        throw new Error(
          `${file} (${q.slug}) : question nationale sans règle ni source`,
        );
      }
      if (
        q.lesson &&
        q.lesson.country !== null &&
        q.lesson.country !== data.country
      ) {
        throw new Error(`${file} (${q.slug}) : leçon d'un autre pays`);
      }
      await linkRules(db, itemId, data.country, cited, `${file} (${q.slug})`);
      const meta = {
        weight: q.weight,
        lessonSlug: q.lesson?.slug ?? null,
        lessonCountryCode: q.lesson?.country ?? null,
        sources: q.sources,
      };
      await db
        .insert(questions)
        .values({ itemId, ...meta })
        .onConflictDoUpdate({ target: questions.itemId, set: meta });
      counts.questions += 1;
      counts.newVersions += created;
    }
  }

  for (const entry of await readYaml(
    path.join(dir, "exam-formats.yaml"),
    examFormatsFile,
  )) {
    const [existing] = await db
      .select({ id: examFormats.id })
      .from(examFormats)
      .where(eq(examFormats.countryCode, entry.country))
      .limit(1);
    if (!existing) {
      await db.insert(examFormats).values({
        countryCode: entry.country,
        config: entry.format,
        sourceUrl: entry.sourceUrl,
        sourceRef: entry.sourceRef,
        sourceConsultedAt: entry.sourceConsultedAt,
        validFrom: entry.validFrom,
        validTo: entry.validTo,
        status: "draft",
        author: "seed:exam-formats.yaml",
      });
    }
    counts.examFormats += 1;
  }

  for (const entry of await readYaml(
    path.join(dir, "consent-ages.yaml"),
    consentAgesFile,
  )) {
    const values = {
      age: entry.age,
      sourceUrl: entry.age === null ? null : entry.sourceUrl,
      sourceRef: entry.age === null ? null : entry.sourceRef,
      sourceConsultedAt: entry.age === null ? null : entry.sourceConsultedAt,
    };
    await db
      .insert(consentAges)
      .values({ countryCode: entry.country, ...values })
      .onConflictDoUpdate({
        target: consentAges.countryCode,
        set: { ...values, updatedAt: new Date() },
      });
    counts.consentAges += 1;
  }

  const signsPath = path.join(dir, "signs.yaml");
  for (const [position, sign] of (
    await readYaml(signsPath, signsFile)
  ).entries()) {
    const { itemId, created } = await upsertTexts(
      db,
      {
        kind: "sign",
        countryCode: null,
        slug: sign.slug,
        sourceLocale: sign.sourceLocale,
        position,
      },
      sign.texts,
      "seed:signs.yaml",
      signsPath,
    );
    await db
      .insert(signs)
      .values({
        itemId,
        shape: sign.shape,
        colours: sign.colours,
        image: sign.image,
      })
      .onConflictDoUpdate({
        target: signs.itemId,
        set: { shape: sign.shape, colours: sign.colours, image: sign.image },
      });
    await db.delete(signCountries).where(eq(signCountries.signItemId, itemId));
    if (sign.countries.length > 0) {
      await db.insert(signCountries).values(
        sign.countries.map((c) => ({
          signItemId: itemId,
          countryCode: c.code,
          officialCode: c.officialCode,
          sourceUrl: c.sourceUrl,
          sourceRef: c.sourceRef,
        })),
      );
    }
    counts.signs += 1;
    counts.newVersions += created;
  }

  for (const file of await yamlFiles(path.join(dir, "scenes"))) {
    const data = await readYaml(file, sceneFile);
    const choiceIds = data.definition.choices
      .map((c) => c.id)
      .sort()
      .join(",");
    for (const [locale, body] of Object.entries(data.texts)) {
      const b = parseBody("scene", body) as SceneBody;
      for (const part of [b.choices, b.consequences]) {
        if (Object.keys(part).sort().join(",") !== choiceIds) {
          throw new Error(
            `${file} (${locale}) : les textes ne couvrent pas exactement les choix ${choiceIds}`,
          );
        }
      }
    }
    const { itemId, created, ruleKeys } = await upsertTexts(
      db,
      {
        kind: "scene",
        countryCode: data.country,
        slug: data.slug,
        sourceLocale: data.sourceLocale,
        position: data.position,
        theme: data.theme,
      },
      data.texts,
      `seed:${path.relative(dir, file)}`,
      file,
    );
    const cited = [
      ...new Set([
        ...ruleKeys,
        ...data.definition.signs.flatMap((s) => (s.ruleKey ? [s.ruleKey] : [])),
      ]),
    ];
    if (data.country && cited.length === 0 && data.sources.length === 0) {
      throw new Error(`${file} : scène nationale sans règle ni source`);
    }
    await linkRules(db, itemId, data.country, cited, file);
    const meta = { definition: data.definition, sources: data.sources };
    await db
      .insert(scenes)
      .values({ itemId, ...meta })
      .onConflictDoUpdate({ target: scenes.itemId, set: meta });
    counts.scenes += 1;
    counts.newVersions += created;
  }

  return counts;
}

/** Used by tests: the content item of a lesson or sheet. */
export async function findItemId(
  db: Database,
  kind: ContentKind,
  countryCode: string | null,
  slug: string,
): Promise<string | null> {
  const [row] = await db
    .select({ id: contentItems.id })
    .from(contentItems)
    .where(
      and(
        eq(contentItems.kind, kind),
        countryCode
          ? eq(contentItems.countryCode, countryCode)
          : isNull(contentItems.countryCode),
        eq(contentItems.slug, slug),
      ),
    );
  return row?.id ?? null;
}
