import { and, eq, inArray, isNull, or } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  contentItems,
  contentVersions,
  scenes,
  type QuestionSource,
} from "@/db/schema";
import type { AppEnv } from "@/env";
import { parseBody, type SceneBody } from "@/domains/contenus/domain/bodies";
import {
  chooseLocale,
  servableStatuses,
  servableVersion,
} from "@/domains/contenus/domain/versions";
import { sceneDefinitionSchema, type SceneDefinition } from "../domain/scene";

export type ResolvedScene = {
  id: string;
  slug: string;
  countryCode: string | null;
  theme: string;
  sources: QuestionSource[];
  definition: SceneDefinition;
  locale: string;
  body: SceneBody;
};

/**
 * Scenes available to a learner of `countryCode`: the common core plus the
 * country's own scenes, each in the best available language.
 */
export async function listScenes(
  db: Database,
  countryCode: string,
  locale: string,
  appEnv: AppEnv,
): Promise<ResolvedScene[]> {
  const rows = await db
    .select({ item: contentItems, meta: scenes })
    .from(contentItems)
    .innerJoin(scenes, eq(scenes.itemId, contentItems.id))
    .where(
      and(
        eq(contentItems.kind, "scene"),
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
        sources: meta.sources,
        definition: sceneDefinitionSchema.parse(meta.definition),
        locale: chosen,
        body: parseBody("scene", version.body),
      },
    ];
  });
}
