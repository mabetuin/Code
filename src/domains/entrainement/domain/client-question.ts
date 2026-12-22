import {
  answerKeyOf,
  type QuestionBody,
} from "@/domains/contenus/domain/bodies";
import type { QuestionType } from "@/domains/examens/domain/format";
import { hasAmbiguousChoices, type AnswerKey } from "./answers";

/**
 * A question ready for the learner's browser: texts with the rule values in
 * force already filled in, and the answer key. Mock exams and practice run in
 * the browser, so the key travels with the question (no stakes here).
 */
export type ClientQuestion = {
  id: string;
  theme: string;
  weight: number;
  type: QuestionType;
  lang: string;
  prompt: string;
  choices: string[];
  key: AnswerKey;
  explanation: string;
  lesson: { slug: string; countryCode: string | null } | null;
};

export type QuestionSource = {
  id: string;
  theme: string;
  weight: number;
  locale: string;
  body: QuestionBody;
  lesson: { slug: string; countryCode: string | null } | null;
};

/**
 * Fills the rule values in and drops questions that became ambiguous (a wrong
 * choice now reading like the right one, typically after a rule change).
 */
export function toClientQuestions(
  questions: readonly QuestionSource[],
  fill: (text: string) => string,
): ClientQuestion[] {
  return questions.flatMap((q) => {
    const b = q.body;
    const choices =
      b.type === "choice"
        ? b.choices.map((c) => ({ text: fill(c.text), correct: c.correct }))
        : [];
    if (b.type === "choice" && hasAmbiguousChoices(choices)) return [];
    return [
      {
        id: q.id,
        theme: q.theme,
        weight: q.weight,
        type: b.type,
        lang: q.locale,
        prompt: fill(b.type === "choice" ? b.stem : b.statement),
        choices: choices.map((c) => c.text),
        key: answerKeyOf(b),
        explanation: fill(b.explanation),
        lesson: q.lesson,
      },
    ];
  });
}
