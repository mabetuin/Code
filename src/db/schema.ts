import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
};

/** Countries the platform covers. National rules reference this table. */
export const countries = pgTable("countries", {
  code: varchar({ length: 2 }).primaryKey(),
  officialLocales: text().array().notNull(),
  enabled: boolean().notNull().default(true),
  ...timestamps,
});

// ---------------------------------------------------------------- Rules (F20, F21)

/** What a rule key means, with its label in every interface language. */
export const ruleDefinitions = pgTable("rule_definitions", {
  key: varchar({ length: 80 }).primaryKey(),
  labels: jsonb().$type<Record<string, string>>().notNull(),
  position: integer().notNull().default(0),
  ...timestamps,
});

export const rules = pgTable(
  "rules",
  {
    id: uuid().primaryKey().defaultRandom(),
    countryCode: varchar({ length: 2 })
      .notNull()
      .references(() => countries.code),
    key: varchar({ length: 80 })
      .notNull()
      .references(() => ruleDefinitions.key),
    unit: varchar({ length: 16 }),
    ...timestamps,
  },
  (t) => [unique().on(t.countryCode, t.key)],
);

export const ruleStatus = pgEnum("rule_status", [
  "draft",
  "validated",
  "retired",
]);

/**
 * One dated value of a rule. `value` is null when no official source has been
 * opened yet. `validFrom` is null when the entry-into-force date is unknown.
 */
export const ruleVersions = pgTable(
  "rule_versions",
  {
    id: uuid().primaryKey().defaultRandom(),
    ruleId: uuid()
      .notNull()
      .references(() => rules.id),
    value: jsonb(),
    note: jsonb().$type<Record<string, string>>(),
    sourceUrl: text().notNull(),
    sourceRef: text().notNull(),
    sourceConsultedAt: date({ mode: "string" }).notNull(),
    validFrom: date({ mode: "string" }),
    validTo: date({ mode: "string" }),
    status: ruleStatus().notNull().default("draft"),
    author: varchar({ length: 120 }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.ruleId)],
);

// ---------------------------------------------------------------- Contents (F03, F23, F24)

export const contentKind = pgEnum("content_kind", [
  "lesson",
  "travel_sheet",
  "sign",
  "question",
  "scene",
]);

export const contentScope = pgEnum("content_scope", ["common", "country"]);

export const contentStatus = pgEnum("content_status", [
  "draft",
  "in_review",
  "to_review",
  "validated",
  "published",
  "archived",
]);

export const contentItems = pgTable(
  "content_items",
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: contentKind().notNull(),
    scope: contentScope().notNull(),
    countryCode: varchar({ length: 2 }).references(() => countries.code),
    slug: varchar({ length: 120 }).notNull(),
    sourceLocale: varchar({ length: 5 }).notNull(),
    position: integer().notNull().default(0),
    /** Chapter of the common core (lessons and questions). */
    theme: varchar({ length: 20 }),
    ...timestamps,
  },
  (t) => [unique().on(t.kind, t.countryCode, t.slug).nullsNotDistinct()],
);

/**
 * Every text of a content item, in every language, is versioned. A version is
 * never modified: editing or restoring creates a new one.
 */
export const contentVersions = pgTable(
  "content_versions",
  {
    id: uuid().primaryKey().defaultRandom(),
    itemId: uuid()
      .notNull()
      .references(() => contentItems.id),
    locale: varchar({ length: 5 }).notNull(),
    number: integer().notNull(),
    status: contentStatus().notNull().default("draft"),
    body: jsonb().notNull(),
    /** For a translation: hash of the source text it was made from (F23). */
    sourceHash: varchar({ length: 64 }),
    restoredFromId: uuid(),
    author: varchar({ length: 120 }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.itemId, t.locale, t.number)],
);

/** Rules a content item refers to, by identifier (never by value). */
export const contentRuleRefs = pgTable(
  "content_rule_refs",
  {
    itemId: uuid()
      .notNull()
      .references(() => contentItems.id),
    ruleId: uuid()
      .notNull()
      .references(() => rules.id),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.ruleId] })],
);

// ---------------------------------------------------------------- Signs (F09)

export const signs = pgTable("signs", {
  itemId: uuid()
    .primaryKey()
    .references(() => contentItems.id),
  shape: varchar({ length: 20 }).notNull(),
  colours: text().array().notNull(),
  image: varchar({ length: 200 }).notNull(),
});

/** A sign is listed for a country only with the official text that defines it. */
export const signCountries = pgTable(
  "sign_countries",
  {
    signItemId: uuid()
      .notNull()
      .references(() => signs.itemId),
    countryCode: varchar({ length: 2 })
      .notNull()
      .references(() => countries.code),
    officialCode: varchar({ length: 20 }).notNull(),
    sourceUrl: text().notNull(),
    sourceRef: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.signItemId, t.countryCode] })],
);

// ---------------------------------------------------------------- Questions and exams (F02, F04, F05)

export type QuestionSource = { url: string; ref: string };

/** Language-independent facts about a question; its texts are content versions. */
export const questions = pgTable("questions", {
  itemId: uuid()
    .primaryKey()
    .references(() => contentItems.id),
  /** Weight in points (2 to 5), used by penalty formats such as Germany's. */
  weight: integer().notNull(),
  /** Lesson to read after a wrong answer: national (same country) or common core. */
  lessonSlug: varchar({ length: 120 }),
  lessonCountryCode: varchar({ length: 2 }),
  /** Official texts backing a national question that cites no rule. */
  sources: jsonb().$type<QuestionSource[]>().notNull().default([]),
});

// ---------------------------------------------------------------- 3D scenes (F28 to F30)

/**
 * Language-independent part of a scene: the declarative definition read by the
 * offline renderer. Rendered files live in public/scenes/, described by their
 * manifest.json (docs/SCENES.md).
 */
export const scenes = pgTable("scenes", {
  itemId: uuid()
    .primaryKey()
    .references(() => contentItems.id),
  definition: jsonb().notNull(),
  /** Official texts backing a national scene, besides the rules it cites. */
  sources: jsonb().$type<QuestionSource[]>().notNull().default([]),
});

/** A country's exam format, dated and sourced like a rule (F05). */
export const examFormats = pgTable(
  "exam_formats",
  {
    id: uuid().primaryKey().defaultRandom(),
    countryCode: varchar({ length: 2 })
      .notNull()
      .references(() => countries.code),
    config: jsonb().notNull(),
    sourceUrl: text().notNull(),
    sourceRef: text().notNull(),
    sourceConsultedAt: date({ mode: "string" }).notNull(),
    validFrom: date({ mode: "string" }),
    validTo: date({ mode: "string" }),
    status: ruleStatus().notNull().default("draft"),
    author: varchar({ length: 120 }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.countryCode)],
);
