import { z } from "zod";
import type { AnswerKey } from "@/domains/entrainement/domain/answers";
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

/** One to four right answers among two to four choices (FR, DE, ES), or true/false (IT). */
export const questionBodySchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("choice"),
    stem: text,
    choices: z
      .array(z.object({ text, correct: z.boolean() }))
      .min(2)
      .max(4)
      .refine((c) => c.some((x) => x.correct), {
        message: "au moins une bonne réponse",
      }),
    explanation: text,
  }),
  z.object({
    type: z.literal("true_false"),
    statement: text,
    isTrue: z.boolean(),
    explanation: text,
  }),
]);

/** Texts of a 3D scene (F28): its motion and choices live in the scene definition. */
const choiceTexts = z.record(z.string().regex(/^[a-z][a-z0-9-]*$/), text);
export const sceneBodySchema = z.object({
  title: text,
  /** Text alternative of the approach, read aloud by the audio version. */
  situation: text,
  question: text,
  choices: choiceTexts,
  consequences: choiceTexts,
  explanation: text,
});

export type LessonBody = z.infer<typeof lessonBodySchema>;
export type SceneBody = z.infer<typeof sceneBodySchema>;
export type TravelSheetBody = z.infer<typeof travelSheetBodySchema>;
export type SignBody = z.infer<typeof signBodySchema>;
export type QuestionBody = z.infer<typeof questionBodySchema>;

export type ContentKind =
  "lesson" | "travel_sheet" | "sign" | "question" | "scene";

type BodyOf = {
  lesson: LessonBody;
  travel_sheet: TravelSheetBody;
  sign: SignBody;
  question: QuestionBody;
  scene: SceneBody;
};

const schemas = {
  lesson: lessonBodySchema,
  travel_sheet: travelSheetBodySchema,
  sign: signBodySchema,
  question: questionBodySchema,
  scene: sceneBodySchema,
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
  if (kind === "question") {
    const b = parseBody("question", body);
    return b.type === "choice"
      ? [b.stem, ...b.choices.map((c) => c.text), b.explanation]
      : [b.statement, b.explanation];
  }
  if (kind === "scene") {
    const b = parseBody("scene", body);
    return [
      b.title,
      b.situation,
      b.question,
      ...Object.values(b.choices),
      ...Object.values(b.consequences),
      b.explanation,
    ];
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

/** What makes an answer right, identical in every language of a question. */
export function answerKeyOf(body: QuestionBody): AnswerKey {
  return body.type === "choice"
    ? {
        type: "choice",
        correct: body.choices.flatMap((c, i) => (c.correct ? [i] : [])),
      }
    : { type: "true_false", isTrue: body.isTrue };
}

/** A translation must keep the same answers as its source. */
export function sameAnswerKey(
  source: QuestionBody,
  translation: QuestionBody,
): boolean {
  return (
    JSON.stringify(answerKeyOf(source)) ===
    JSON.stringify(answerKeyOf(translation))
  );
}
