import { and, eq, inArray, isNull, or } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  contentItems,
  contentVersions,
  questions,
  type QuestionSource,
} from "@/db/schema";
import type { AppEnv } from "@/env";
import { parseBody, type QuestionBody } from "../domain/bodies";
import {
  chooseLocale,
  servableStatuses,
  servableVersion,
} from "../domain/versions";

export type ResolvedQuestion = {
  id: string;
  slug: string;
  countryCode: string | null;
  theme: string;
  weight: number;
  lesson: { slug: string; countryCode: string | null } | null;
  sources: QuestionSource[];
  locale: string;
  body: QuestionBody;
};

/**
 * Questions available to a learner of `countryCode`: the common core plus the
 * country's own questions, each in the best available language.
 */
export async function listQuestions(
  db: Database,
  countryCode: string,
  locale: string,
  appEnv: AppEnv,
): Promise<ResolvedQuestion[]> {
  const rows = await db
    .select({ item: contentItems, meta: questions })
    .from(contentItems)
    .innerJoin(questions, eq(questions.itemId, contentItems.id))
    .where(
      and(
        eq(contentItems.kind, "question"),
        or(
          isNull(contentItems.countryCode),
          eq(contentItems.countryCode, countryCode),
        ),
      ),
    )
    .orderBy(contentItems.countryCode, contentItems.position);
  if (rows.length === 0) return [];

  const versions = await db
    .select()
    .from(contentVersions)
    .where(
      and(
        inArray(
          contentVersions.itemId,
          rows.map((r) => r.item.id),
        ),
        inArray(contentVersions.status, [...servableStatuses(appEnv)]),
      ),
    );

  return rows.flatMap(({ item, meta }) => {
    const own = versions.filter((v) => v.itemId === item.id);
    const chosen = chooseLocale(
      [...new Set(own.map((v) => v.locale))],
      locale,
      item.sourceLocale,
    );
    const version = chosen ? servableVersion(own, chosen, appEnv) : null;
    if (!chosen || !version || !item.theme) return [];
    return [
      {
        id: item.id,
        slug: item.slug,
        countryCode: item.countryCode,
        theme: item.theme,
        weight: meta.weight,
        lesson: meta.lessonSlug
          ? { slug: meta.lessonSlug, countryCode: meta.lessonCountryCode }
          : null,
        sources: meta.sources,
        locale: chosen,
        body: parseBody("question", version.body),
      },
    ];
  });
}
