import { getDb } from "@/db/client";
import { listQuestions } from "@/domains/contenus/infra/questions-repository";
import { plainRuleText, ruleContext } from "@/domains/regles/ui/rule-context";
import { getEnv } from "@/env";
import { assembleExam, seededRandom } from "@/domains/examens/domain/assembly";
import type { ExamFormat } from "@/domains/examens/domain/format";
import type { Locale } from "@/i18n/routing";
import {
  toClientQuestions,
  type ClientQuestion,
} from "../domain/client-question";

/**
 * Questions for a learner of `country` (common core and national), with the
 * rule values in force today filled in, ready for the browser.
 */
export async function loadClientPool(
  country: string,
  locale: Locale,
): Promise<ClientQuestion[]> {
  const [questions, ctx] = await Promise.all([
    listQuestions(getDb(), country, locale, getEnv().APP_ENV),
    ruleContext(country, locale),
  ]);
  return toClientQuestions(questions, (text) => plainRuleText(text, ctx));
}

/** Fisher–Yates with Math.random: a new series on every page load. */
export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/** Draws a mock exam for the format, with a fresh random seed. */
export function drawExam(
  format: ExamFormat,
  pool: readonly ClientQuestion[],
): ClientQuestion[] {
  const ids = assembleExam(
    format,
    pool,
    seededRandom(Math.floor(Math.random() * 2 ** 31)),
  );
  return ids
    .map((id) => pool.find((q) => q.id === id))
    .filter((q) => q !== undefined);
}
