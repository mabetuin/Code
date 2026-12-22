import {
  type AnyPgColumn,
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
    /** Back-office account that wrote it; null for loaded content (F22). */
    createdBy: uuid().references((): AnyPgColumn => users.id, {
      onDelete: "set null",
    }),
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
  /** Translation read by a native reviewer, awaiting the country's expert. */
  "reviewed",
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
    createdBy: uuid().references((): AnyPgColumn => users.id, {
      onDelete: "set null",
    }),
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

// ---------------------------------------------------------------- Accounts (F12 to F15)

/**
 * F13: age below which a parent must consent (GDPR art. 8), by country of
 * residence. `age` is null without an opened official source: 16 applies.
 */
export const consentAges = pgTable("consent_ages", {
  countryCode: varchar({ length: 2 }).primaryKey(),
  age: integer(),
  sourceUrl: text(),
  sourceRef: text(),
  sourceConsultedAt: date({ mode: "string" }),
  ...timestamps,
});

export const ageBand = pgEnum("age_band", [
  "under_consent_age",
  "minor_over_consent_age",
  "adult",
  "unknown",
]);

export const parentalConsentState = pgEnum("parental_consent_state", [
  "not_required",
  "pending",
  "granted",
]);

/** Minimal collection: an e-mail address or a passkey, a country, an age band. */
export const users = pgTable("users", {
  id: uuid().primaryKey().defaultRandom(),
  email: varchar({ length: 254 }).unique(),
  residenceCountry: varchar({ length: 2 }).notNull(),
  ageBand: ageBand().notNull(),
  parentalConsent: parentalConsentState().notNull(),
  /** Language of the e-mails sent to this learner. */
  locale: varchar({ length: 5 }).notNull(),
  lastActiveAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  purgeNoticeAt: timestamp({ withTimezone: true }),
  prefs: jsonb().$type<{
    game: boolean;
    sounds: boolean;
    animations: boolean;
    at: number;
  }>(),
  ...timestamps,
});

const userRef = () =>
  uuid()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const passkeys = pgTable("passkeys", {
  id: uuid().primaryKey().defaultRandom(),
  userId: userRef(),
  /** base64url, as WebAuthn gives it. */
  credentialId: text().notNull().unique(),
  publicKey: text().notNull(),
  counter: integer().notNull().default(0),
  transports: text().array().notNull().default([]),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp({ withTimezone: true }),
});

export const magicLinks = pgTable(
  "magic_links",
  {
    tokenHash: varchar({ length: 64 }).primaryKey(),
    email: varchar({ length: 254 }).notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    usedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.email, t.createdAt)],
);

export const sessions = pgTable("sessions", {
  idHash: varchar({ length: 64 }).primaryKey(),
  userId: userRef(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const challengePurpose = pgEnum("challenge_purpose", [
  "register",
  "login",
]);

/** A WebAuthn ceremony in progress (5 minutes). */
export const webauthnChallenges = pgTable("webauthn_challenges", {
  id: uuid().primaryKey().defaultRandom(),
  challenge: text().notNull(),
  purpose: challengePurpose().notNull(),
  /** Adding a passkey to an existing account. */
  userId: uuid().references(() => users.id, { onDelete: "cascade" }),
  /** Creating an account with a passkey: the profile chosen beforehand. */
  pending: jsonb().$type<{
    webauthnUserId: string;
    residenceCountry: string;
    ageBand: string;
    locale: string;
  }>(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

export const consentStatus = pgEnum("consent_status", [
  "pending",
  "granted",
  "refused",
]);

export const parentalConsents = pgTable("parental_consents", {
  id: uuid().primaryKey().defaultRandom(),
  userId: userRef(),
  parentEmail: varchar({ length: 254 }).notNull(),
  tokenHash: varchar({ length: 64 }).notNull().unique(),
  status: consentStatus().notNull().default("pending"),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  decidedAt: timestamp({ withTimezone: true }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** F14: progress of a learner for one country (same format as in the browser). */
export const learnerProgress = pgTable(
  "learner_progress",
  {
    userId: userRef(),
    countryCode: varchar({ length: 2 }).notNull(),
    snapshot: jsonb().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.countryCode] })],
);

// ---------------------------------------------------------------- Back-office (F22, F24, F25)

export const staffRole = pgEnum("staff_role", [
  "admin",
  "author",
  "expert",
  "translator",
  "reviewer",
]);

/**
 * F22: rights by country (author, expert; "eu" for the common core) or by
 * language (translator, reviewer). Staff sign in like learners.
 */
export const staffRoles = pgTable(
  "staff_roles",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userRef(),
    role: staffRole().notNull(),
    country: varchar({ length: 2 }),
    locale: varchar({ length: 5 }),
    grantedBy: uuid().references((): AnyPgColumn => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.userId, t.role, t.country, t.locale).nullsNotDistinct(),
  ],
);

/**
 * F24: every editorial act, never modified. With the versions themselves,
 * this is the full history of a content or a rule.
 */
export const editorialEvents = pgTable(
  "editorial_events",
  {
    id: uuid().primaryKey().defaultRandom(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    actorId: uuid().references((): AnyPgColumn => users.id, {
      onDelete: "set null",
    }),
    /** e.g. content.submit, rule.validate, role.grant, report.answer */
    action: varchar({ length: 40 }).notNull(),
    itemId: uuid(),
    ruleId: uuid(),
    versionId: uuid(),
    fromStatus: varchar({ length: 20 }),
    toStatus: varchar({ length: 20 }),
    detail: jsonb().$type<Record<string, unknown>>(),
  },
  (t) => [index().on(t.itemId), index().on(t.ruleId)],
);

export const reportCategory = pgEnum("report_category", [
  "rule",
  "translation",
  "question",
  "accessibility",
  "other",
]);
export const reportStatus = pgEnum("report_status", [
  "received",
  "in_progress",
  "fixed",
  "rejected",
]);

/** F25: an error reported by a visitor, followed with a token. */
export const errorReports = pgTable(
  "error_reports",
  {
    id: uuid().primaryKey().defaultRandom(),
    tokenHash: varchar({ length: 64 }).notNull().unique(),
    pagePath: varchar({ length: 300 }).notNull(),
    locale: varchar({ length: 5 }).notNull(),
    countryCode: varchar({ length: 2 }),
    category: reportCategory().notNull(),
    message: text().notNull(),
    status: reportStatus().notNull().default("received"),
    answer: text(),
    answeredBy: uuid().references((): AnyPgColumn => users.id, {
      onDelete: "set null",
    }),
    answeredAt: timestamp({ withTimezone: true }),
    /** Salted hash of the sender's address, for the rate limit; erased after a day. */
    sourceHash: varchar({ length: 64 }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.createdAt), index().on(t.sourceHash)],
);

/** Random salt of the day for `sourceHash`, deleted after two days. */
export const reportSalts = pgTable("report_salts", {
  day: date({ mode: "string" }).primaryKey(),
  salt: varchar({ length: 64 }).notNull(),
});

// ---------------------------------------------------------------- Advertising (F37 to F41)

export const adProvider = pgEnum("ad_provider", ["none", "adsense"]);
export const adCmp = pgEnum("ad_cmp", ["none", "tcf"]);

/** One row (id 1), read on every request: switching off needs no deployment. */
export const adSettings = pgTable("ad_settings", {
  id: integer().primaryKey().default(1),
  enabled: boolean().notNull().default(false),
  provider: adProvider().notNull().default("none"),
  adsenseClient: varchar({ length: 30 }),
  cmp: adCmp().notNull().default("none"),
  cmpScriptUrl: text(),
  blockedCategories: text().array().notNull().default([]),
  updatedBy: uuid().references((): AnyPgColumn => users.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** A slot of a page type, for every country and language or a narrower one. */
export const adPlacements = pgTable(
  "ad_placements",
  {
    id: uuid().primaryKey().defaultRandom(),
    pageType: varchar({ length: 30 }).notNull(),
    slot: integer().notNull(),
    country: varchar({ length: 2 }),
    locale: varchar({ length: 5 }),
    adUnit: varchar({ length: 20 }),
    enabled: boolean().notNull().default(true),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.pageType, t.slot, t.country, t.locale).nullsNotDistinct(),
  ],
);

export const adReportReason = pgEnum("ad_report_reason", [
  "blocked_category",
  "misleading",
  "inappropriate",
  "looks_like_content",
  "other",
]);

/** F41: an ad reported by a visitor. The ad itself is not known to the site. */
export const adReports = pgTable(
  "ad_reports",
  {
    id: uuid().primaryKey().defaultRandom(),
    pagePath: varchar({ length: 300 }).notNull(),
    slot: integer().notNull(),
    reason: adReportReason().notNull(),
    message: text(),
    sourceHash: varchar({ length: 64 }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index().on(t.createdAt), index().on(t.sourceHash)],
);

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
