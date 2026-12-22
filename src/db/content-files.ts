import { z } from "zod";
import { PILOT_COUNTRIES } from "@/domains/regles/domain/countries";
import { ruleValueSchema } from "@/domains/regles/domain/values";
import {
  SIGN_COLOURS,
  SIGN_SHAPES,
} from "@/domains/contenus/domain/sign-search";
import { THEMES } from "@/domains/contenus/domain/themes";
import { examFormatSchema } from "@/domains/examens/domain/format";
import { sceneDefinitionSchema } from "@/domains/simulation/domain/scene";
import { routing } from "@/i18n/routing";

/**
 * Formats of the demonstration content files in `content/` (YAML).
 * Everything loaded from them is a draft: only a human expert validates.
 */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const locale = z.enum(routing.locales);
const country = z.enum(PILOT_COUNTRIES);
/** Some languages only (notes, texts). */
const someLocales = z.partialRecord(locale, z.string().min(1));
/** Every interface language is required (Zod 4 records on an enum are exhaustive). */
const allLocales = z.record(locale, z.string().min(1));
const ruleKey = z.string().regex(/^[a-z0-9_.]+$/);
const https = z.url({ protocol: /^https$/ });

export const ruleDefinitionsFile = z.array(
  z.object({ key: ruleKey, labels: allLocales }),
);

export const countryRulesFile = z.object({
  country,
  rules: z.array(
    z.object({
      key: ruleKey,
      unit: z.string().min(1).nullable(),
      versions: z
        .array(
          z.object({
            value: ruleValueSchema.nullable(),
            note: someLocales.optional(),
            sourceUrl: https,
            sourceRef: z.string().min(1),
            sourceConsultedAt: isoDate,
            validFrom: isoDate.nullable(),
            validTo: isoDate.nullable().default(null),
          }),
        )
        .min(1),
    }),
  ),
});

const slug = z.string().regex(/^[a-z0-9-]+$/);
const theme = z.enum(THEMES);

export const contentFile = z.object({
  kind: z.enum(["lesson", "travel_sheet"]),
  slug,
  country: country.nullable(),
  sourceLocale: locale,
  position: z.number().int().default(0),
  theme: theme.optional(),
  texts: z.partialRecord(locale, z.unknown()),
});

export const questionsFile = z.object({
  country: country.nullable(),
  sourceLocale: locale,
  questions: z.array(
    z.object({
      slug,
      theme,
      weight: z.number().int().min(2).max(5),
      /** Lesson to read after a wrong answer, in the same country or the common core. */
      lesson: z.object({ slug, country: country.nullable() }).optional(),
      /** Rules the question depends on without citing them (e.g. its wrong choices). */
      relatedRules: z.array(ruleKey).default([]),
      sources: z
        .array(z.object({ url: https, ref: z.string().min(1) }))
        .default([]),
      texts: z.partialRecord(locale, z.unknown()),
    }),
  ),
});

/** A 3D scene: its definition is validated by the simulation domain. */
export const sceneFile = z.object({
  slug,
  country: country.nullable(),
  theme,
  sourceLocale: locale,
  position: z.number().int().default(0),
  sources: z
    .array(z.object({ url: https, ref: z.string().min(1) }))
    .default([]),
  definition: sceneDefinitionSchema,
  texts: z.partialRecord(locale, z.unknown()),
});

export const examFormatsFile = z.array(
  z.object({
    country,
    validFrom: isoDate.nullable(),
    validTo: isoDate.nullable().default(null),
    sourceUrl: https,
    sourceRef: z.string().min(1),
    sourceConsultedAt: isoDate,
    format: examFormatSchema,
  }),
);

/**
 * F13: national age of digital consent (GDPR art. 8). A value needs an opened
 * official source; without one, `age` stays null and 16 applies.
 */
export const consentAgesFile = z.array(
  z.union([
    z.object({
      country: z.string().regex(/^[a-z]{2}$/),
      age: z.number().int().min(13).max(16),
      sourceUrl: https,
      sourceRef: z.string().min(1),
      sourceConsultedAt: isoDate,
    }),
    z.object({ country: z.string().regex(/^[a-z]{2}$/), age: z.null() }),
  ]),
);

export const signsFile = z.array(
  z.object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    shape: z.enum(SIGN_SHAPES),
    colours: z.array(z.enum(SIGN_COLOURS)).min(1),
    image: z.string().regex(/^\/signs\/[a-z0-9-]+\.svg$/),
    sourceLocale: locale,
    countries: z.array(
      z.object({
        code: country,
        officialCode: z.string().min(1),
        sourceUrl: https,
        sourceRef: z.string().min(1),
      }),
    ),
    texts: z.partialRecord(locale, z.unknown()),
  }),
);
