import { getDb } from "@/db/client";
import { loadExamFormat } from "@/domains/examens/infra/exam-formats-repository";
import { PILOT_TIME_ZONE, isoDateIn } from "@/domains/regles/domain/dates";
import { ruleModeFor } from "@/domains/regles/infra/rules-repository";
import { plainRuleText, ruleContext } from "@/domains/regles/ui/rule-context";
import { getEnv } from "@/env";
import type { Locale } from "@/i18n/routing";
import { listScenes } from "../infra/scenes-repository";

/** What the browser needs to play a scene: texts with today's rule values. */
export type ClientScene = {
  id: string;
  slug: string;
  theme: string;
  /** Folder of the rendered files, holding manifest.json. */
  base: string;
  locale: string;
  title: string;
  situation: string;
  question: string;
  choices: { id: string; text: string; correct: boolean }[];
  consequences: Record<string, string>;
  explanation: string;
  sources: { url: string; ref: string }[];
};

/** Stable order of the choices, so that the right one is not always first. */
function rotation(slug: string, n: number): number {
  let h = 0;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % n;
}

export async function loadClientScenes(
  country: string,
  locale: Locale,
): Promise<ClientScene[]> {
  const [scenes, ctx] = await Promise.all([
    listScenes(getDb(), country, locale, getEnv().APP_ENV),
    ruleContext(country, locale),
  ]);
  const fill = (text: string) => plainRuleText(text, ctx);
  return scenes.map((s) => {
    const choices = s.definition.choices.map((c) => ({
      id: c.id,
      correct: c.correct,
      text: fill(s.body.choices[c.id] ?? c.id),
    }));
    const r = rotation(s.slug, choices.length);
    return {
      id: s.id,
      slug: s.slug,
      theme: s.theme,
      base: `/scenes/${s.countryCode ?? "common"}/${s.slug}`,
      locale: s.locale,
      title: fill(s.body.title),
      situation: fill(s.body.situation),
      question: fill(s.body.question),
      choices: [...choices.slice(r), ...choices.slice(0, r)],
      consequences: Object.fromEntries(
        Object.entries(s.body.consequences).map(([k, v]) => [k, fill(v)]),
      ),
      explanation: fill(s.body.explanation),
      sources: s.sources,
    };
  });
}

/**
 * Exam mode (F33): the time per scene follows the country's mock exam format
 * (its duration shared among its questions). Null when no duration is sourced.
 */
export async function examSecondsPerScene(
  country: string,
): Promise<number | null> {
  const today = isoDateIn(PILOT_TIME_ZONE, new Date());
  const inForce = await loadExamFormat(
    getDb(),
    country,
    today,
    ruleModeFor(getEnv().APP_ENV),
  );
  const format = inForce?.format;
  if (!format || !format.durationMinutes) return null;
  return Math.round((format.durationMinutes * 60) / format.questionCount);
}
