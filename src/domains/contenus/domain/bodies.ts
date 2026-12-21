import { z } from "zod";
import { extractRuleKeys } from "@/domains/regles/domain/placeholders";

const text = z.string().trim().min(1);

const illustration = z.object({
  src: z.string().regex(/^\/illustrations\/[a-z0-9-]+\.svg$/),
  alt: text,
});

export const lessonBodySchema = z.object({
  title: text,
  summary: text,
  minutes: z.number().int().min(1).max(15),
  sections: z
    .array(
      z.object({
        heading: text,
        paragraphs: z.array(text).min(1),
        illustration: illustration.optional(),
      }),
    )
    .min(1),
});

export const travelSheetBodySchema = z.object({
  title: text,
  intro: text,
  ruleKeys: z.array(z.string().regex(/^[a-z0-9_.]+$/)).min(1),
  tips: z.array(text),
  authority: z.object({ name: text, url: z.url({ protocol: /^https$/ }) }),
});

export const signBodySchema = z.object({
  name: text,
  meaning: text,
  keywords: z.array(text),
});

export type LessonBody = z.infer<typeof lessonBodySchema>;
export type TravelSheetBody = z.infer<typeof travelSheetBodySchema>;
export type SignBody = z.infer<typeof signBodySchema>;

export type ContentKind = "lesson" | "travel_sheet" | "sign";

type BodyOf = {
  lesson: LessonBody;
  travel_sheet: TravelSheetBody;
  sign: SignBody;
};

const schemas = {
  lesson: lessonBodySchema,
  travel_sheet: travelSheetBodySchema,
  sign: signBodySchema,
} as const;

export function parseBody<K extends ContentKind>(
  kind: K,
  body: unknown,
): BodyOf[K] {
  return schemas[kind].parse(body) as BodyOf[K];
}

/** Every human-readable text of a body (rule references, search). */
export function textsOf(kind: ContentKind, body: unknown): string[] {
  if (kind === "lesson") {
    const b = parseBody("lesson", body);
    return [
      b.title,
      b.summary,
      ...b.sections.flatMap((s) => [
        s.heading,
        ...s.paragraphs,
        ...(s.illustration ? [s.illustration.alt] : []),
      ]),
    ];
  }
  if (kind === "travel_sheet") {
    const b = parseBody("travel_sheet", body);
    return [b.title, b.intro, ...b.tips, b.authority.name];
  }
  const b = parseBody("sign", body);
  return [b.name, b.meaning, ...b.keywords];
}

/** Rules a body refers to: placeholders in texts, plus the sheet's rule list. */
export function ruleKeysOf(kind: ContentKind, body: unknown): string[] {
  const listed =
    kind === "travel_sheet" ? parseBody("travel_sheet", body).ruleKeys : [];
  return [...new Set([...listed, ...extractRuleKeys(textsOf(kind, body))])];
}

/** A translation must refer to exactly the same rules as its source. */
export function sameRuleRefs(
  kind: ContentKind,
  source: unknown,
  translation: unknown,
): boolean {
  const a = ruleKeysOf(kind, source).sort();
  const b = ruleKeysOf(kind, translation).sort();
  return a.length === b.length && a.every((key, i) => key === b[i]);
}
