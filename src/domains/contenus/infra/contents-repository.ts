import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  contentItems,
  contentVersions,
  signCountries,
  signs,
} from "@/db/schema";
import type { AppEnv } from "@/env";
import { parseBody, type ContentKind, type SignBody } from "../domain/bodies";
import type { SearchableSign } from "../domain/sign-search";
import {
  chooseLocale,
  isStale,
  latestPerLocale,
  restoredVersion,
  servableStatuses,
  servableVersion,
} from "../domain/versions";

type ItemRow = typeof contentItems.$inferSelect;
type VersionRow = typeof contentVersions.$inferSelect;

export type ResolvedContent<K extends ContentKind> = {
  item: ItemRow;
  locale: string;
  requestedLocale: string;
  body: ReturnType<typeof parseBody<K>>;
  versionNumber: number;
};

async function servableVersionsOf(
  db: Database,
  itemIds: string[],
  appEnv: AppEnv,
) {
  if (itemIds.length === 0) return [];
  return db
    .select()
    .from(contentVersions)
    .where(
      and(
        inArray(contentVersions.itemId, itemIds),
        inArray(contentVersions.status, [...servableStatuses(appEnv)]),
      ),
    );
}

function resolve<K extends ContentKind>(
  kind: K,
  item: ItemRow,
  versions: VersionRow[],
  requestedLocale: string,
  appEnv: AppEnv,
): ResolvedContent<K> | null {
  const own = versions.filter((v) => v.itemId === item.id);
  const locales = [...new Set(own.map((v) => v.locale))];
  const locale = chooseLocale(locales, requestedLocale, item.sourceLocale);
  if (!locale) return null;
  const version = servableVersion(own, locale, appEnv);
  if (!version) return null;
  return {
    item,
    locale,
    requestedLocale,
    body: parseBody(kind, version.body),
    versionNumber: version.number,
  };
}

type Where = { kind: ContentKind; countryCode: string | null; slug?: string };

function itemFilter({ kind, countryCode, slug }: Where) {
  return and(
    eq(contentItems.kind, kind),
    countryCode === null
      ? isNull(contentItems.countryCode)
      : eq(contentItems.countryCode, countryCode),
    slug ? eq(contentItems.slug, slug) : undefined,
  );
}

/** One content in the best available language, or null if nothing is servable. */
export async function getContent<K extends ContentKind>(
  db: Database,
  where: Where & { kind: K; slug: string },
  locale: string,
  appEnv: AppEnv,
): Promise<ResolvedContent<K> | null> {
  const [item] = await db.select().from(contentItems).where(itemFilter(where));
  if (!item) return null;
  const versions = await servableVersionsOf(db, [item.id], appEnv);
  return resolve(where.kind, item, versions, locale, appEnv);
}

export async function listContents<K extends ContentKind>(
  db: Database,
  where: Where & { kind: K },
  locale: string,
  appEnv: AppEnv,
): Promise<ResolvedContent<K>[]> {
  const items = await db
    .select()
    .from(contentItems)
    .where(itemFilter(where))
    .orderBy(asc(contentItems.position), asc(contentItems.slug));
  const versions = await servableVersionsOf(
    db,
    items.map((i) => i.id),
    appEnv,
  );
  return items
    .map((item) => resolve(where.kind, item, versions, locale, appEnv))
    .filter((c): c is ResolvedContent<K> => c !== null);
}

export type SignEntry = SearchableSign & {
  image: string;
  locale: string;
  body: SignBody;
};

export async function listSigns(
  db: Database,
  locale: string,
  appEnv: AppEnv,
): Promise<SignEntry[]> {
  const resolved = await listContents(
    db,
    { kind: "sign", countryCode: null },
    locale,
    appEnv,
  );
  if (resolved.length === 0) return [];
  const ids = resolved.map((r) => r.item.id);
  const shapes = await db
    .select()
    .from(signs)
    .where(inArray(signs.itemId, ids));
  const links = await db
    .select()
    .from(signCountries)
    .where(inArray(signCountries.signItemId, ids))
    .orderBy(asc(signCountries.countryCode));
  return resolved.flatMap((r) => {
    const sign = shapes.find((s) => s.itemId === r.item.id);
    if (!sign) return [];
    return [
      {
        slug: r.item.slug,
        shape: sign.shape,
        colours: sign.colours,
        image: sign.image,
        countries: links
          .filter((l) => l.signItemId === r.item.id)
          .map((l) => ({ code: l.countryCode, officialCode: l.officialCode })),
        texts: r.body,
        body: r.body,
        locale: r.locale,
      },
    ];
  });
}

/** F23: translations whose source text changed since they were made. */
export async function staleTranslations(db: Database, itemId: string) {
  const [item] = await db
    .select()
    .from(contentItems)
    .where(eq(contentItems.id, itemId));
  if (!item) return [];
  const versions = await db
    .select()
    .from(contentVersions)
    .where(eq(contentVersions.itemId, itemId));
  const latest = latestPerLocale(versions);
  const source = latest.get(item.sourceLocale);
  if (!source) return [];
  return [...latest.values()].filter(
    (v) =>
      v.locale !== item.sourceLocale &&
      v.status !== "archived" &&
      isStale(v, source.body),
  );
}

/** Adds a new version of one language. Versions are never modified. */
export async function addVersion(
  db: Database,
  input: {
    itemId: string;
    locale: string;
    body: unknown;
    author: string;
    sourceHash?: string | null;
  },
): Promise<VersionRow> {
  const existing = await db
    .select({ number: contentVersions.number })
    .from(contentVersions)
    .where(
      and(
        eq(contentVersions.itemId, input.itemId),
        eq(contentVersions.locale, input.locale),
      ),
    );
  const number = Math.max(0, ...existing.map((v) => v.number)) + 1;
  const [row] = await db
    .insert(contentVersions)
    .values({
      itemId: input.itemId,
      locale: input.locale,
      number,
      body: input.body,
      author: input.author,
      sourceHash: input.sourceHash ?? null,
    })
    .returning();
  return row as VersionRow;
}

/** F24: restores an old version as a new draft. */
export async function restoreVersion(
  db: Database,
  input: { itemId: string; locale: string; number: number; author: string },
): Promise<VersionRow> {
  const versions = await db
    .select()
    .from(contentVersions)
    .where(eq(contentVersions.itemId, input.itemId));
  const planned = restoredVersion(versions, input.locale, input.number);
  const [row] = await db
    .insert(contentVersions)
    .values({ itemId: input.itemId, ...planned, author: input.author })
    .returning();
  return row as VersionRow;
}
