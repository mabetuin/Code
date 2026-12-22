import { normalize } from "@/domains/contenus/domain/sign-search";

/** What the learner needs to know to check an answer (never the texts). */
export type AnswerKey =
  | { type: "choice"; correct: readonly number[] }
  | { type: "true_false"; isTrue: boolean };

export type Answer =
  | { type: "choice"; selected: readonly number[] }
  | { type: "true_false"; value: boolean };

/** A choice question is right only if exactly the right choices are selected. */
export function isAnswerCorrect(
  key: AnswerKey,
  answer: Answer | null,
): boolean {
  if (!answer || answer.type !== key.type) return false;
  if (key.type === "true_false")
    return answer.type === "true_false" && answer.value === key.isTrue;
  if (answer.type !== "choice") return false;
  const selected = new Set(answer.selected);
  return (
    selected.size === key.correct.length &&
    key.correct.every((i) => selected.has(i))
  );
}

/**
 * A question whose wrong choice reads like a right one cannot be served.
 * It happens when a rule changes and a distractor becomes the value in force.
 */
export function hasAmbiguousChoices(
  choices: readonly { text: string; correct: boolean }[],
): boolean {
  const right = new Set(
    choices.filter((c) => c.correct).map((c) => normalize(c.text)),
  );
  return choices.some((c) => !c.correct && right.has(normalize(c.text)));
}
