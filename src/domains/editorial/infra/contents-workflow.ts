import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/db/client";
import { contentItems, contentVersions, editorialEvents } from "@/db/schema";
import {
  parseBody,
  sameRuleRefs,
  type ContentKind,
} from "@/domains/contenus/domain/bodies";
import {
  contentHash,
  isStale,
  latestPerLocale,
  restoredVersion,
} from "@/domains/contenus/domain/versions";
import { scopeOfCountry, type Grant } from "../domain/roles";
import { textUnits, withTexts } from "../domain/texts";
import {
  canWrite,
  checkContentAction,
  contentActionsFor,
  planPublish,
  type ContentAction,
  type ContentContext,
  type Refusal,
} from "../domain/workflow";

export type Actor = { id: string; grants: readonly Grant[] };
type ItemRow = typeof contentItems.$inferSelect;
type VersionRow = typeof contentVersions.$inferSelect;

export type LocaleState = {
  version: VersionRow;
  context: ContentContext;
};

export type ItemState = {
  item: ItemRow;
  scope: string;
  source: VersionRow | null;
  /** Latest version of every language, the source first. */
  locales: LocaleState[];
};

function stateOf(item: ItemRow, versions: readonly VersionRow[]): ItemState {
  const latest = latestPerLocale(versions);
  const source = latest.get(item.sourceLocale) ?? null;
  const scope = scopeOfCountry(item.countryCode);
  const locales = [...latest.values()]
    .sort((a, b) =>
      a.locale === item.sourceLocale
        ? -1
        : b.locale === item.sourceLocale
          ? 1
          : a.locale.localeCompare(b.locale),
    )
    .map((version): LocaleState => {
      const isSource = version.locale === item.sourceLocale;
      return {
        version,
        context: {
          status: version.status,
          isSource,
          scope,
          locale: version.locale,
          creatorId: version.createdBy,
          stale: !isSource && source !== null && isStale(version, source.body),
          sourcePublished: source?.status === "published",
        },
      };
    });
  return { item, scope, source, locales };
}

export type ItemFilter = {
  scope?: string;
  kind?: ContentKind;
};

/** Every content item with the state of each language (back-office lists). */
export async function listItemStates(
  db: Database,
  filter: ItemFilter = {},
): Promise<ItemState[]> {
  const country =
    filter.scope === undefined
      ? undefined
      : filter.scope === "eu"
        ? isNull(contentItems.countryCode)
        : eq(contentItems.countryCode, filter.scope);
  const items = await db
    .select()
    .from(contentItems)
    .where(
      and(
        country,
        filter.kind ? eq(contentItems.kind, filter.kind) : undefined,
      ),
    )
    .orderBy(
      asc(contentItems.kind),
      asc(contentItems.position),
      asc(contentItems.slug),
    );
  if (items.length === 0) return [];
  const versions = await db
    .select()
    .from(contentVersions)
    .where(
      inArray(
        contentVersions.itemId,
        items.map((i) => i.id),
      ),
    );
  return items.map((item) =>
    stateOf(
      item,
      versions.filter((v) => v.itemId === item.id),
    ),
  );
}

export async function itemState(
  db: Database,
  itemId: string,
): Promise<(ItemState & { versions: VersionRow[] }) | null> {
  const [item] = await db
    .select()
    .from(contentItems)
    .where(eq(contentItems.id, itemId));
  if (!item) return null;
  const versions = await db
    .select()
    .from(contentVersions)
    .where(eq(contentVersions.itemId, itemId))
    .orderBy(asc(contentVersions.locale), desc(contentVersions.number));
  return { ...stateOf(item, versions), versions };
}

export async function itemHistory(db: Database, itemId: string) {
  return db
    .select()
    .from(editorialEvents)
    .where(eq(editorialEvents.itemId, itemId))
    .orderBy(desc(editorialEvents.at));
}

/** Actions the actor may take now on each language of an item. */
export function actionsOn(state: ItemState, actor: Actor) {
  return state.locales.map((l) => ({
    locale: l.version.locale,
    versionId: l.version.id,
    actions: contentActionsFor({
      actorId: actor.id,
      grants: actor.grants,
      ...l.context,
    }),
  }));
}

export type ActionResult =
  | { ok: true; to: string }
  | { ok: false; reason: Refusal | "unknown" | "not_latest" };

/**
 * Moves the latest version of a language through the circuit (F22). Only
 * the latest version moves: an older one is restored first (F24).
 */
export async function applyContentAction(
  db: Database,
  input: { versionId: string; action: ContentAction; actor: Actor },
): Promise<ActionResult> {
  return db.transaction(async (tx) => {
    const [version] = await tx
      .select()
      .from(contentVersions)
      .where(eq(contentVersions.id, input.versionId))
      .for("update");
    if (!version) return { ok: false, reason: "unknown" } as const;
    const [item] = await tx
      .select()
      .from(contentItems)
      .where(eq(contentItems.id, version.itemId));
    if (!item) return { ok: false, reason: "unknown" } as const;
    const versions = await tx
      .select()
      .from(contentVersions)
      .where(eq(contentVersions.itemId, item.id));
    const state = stateOf(item, versions);
    const current = state.locales.find((l) => l.version.id === version.id);
    if (!current) return { ok: false, reason: "not_latest" } as const;
    const decision = checkContentAction({
      action: input.action,
      actorId: input.actor.id,
      grants: input.actor.grants,
      ...current.context,
    });
    if (!decision.ok) return decision;
    if (version.status === "reviewed" && input.action === "approve") {
      // Two different people: the one who read the translation cannot also
      // validate it as the country's expert.
      const [review] = await tx
        .select({ actorId: editorialEvents.actorId })
        .from(editorialEvents)
        .where(
          and(
            eq(editorialEvents.versionId, version.id),
            eq(editorialEvents.toStatus, "reviewed"),
          ),
        )
        .orderBy(desc(editorialEvents.at))
        .limit(1);
      if (review?.actorId === input.actor.id) {
        return { ok: false, reason: "own_work" } as const;
      }
    }
    if (input.action === "publish") {
      const { archive } = planPublish(versions, version.id);
      if (archive.length > 0) {
        await tx
          .update(contentVersions)
          .set({ status: "archived" })
          .where(inArray(contentVersions.id, archive));
      }
    }
    await tx
      .update(contentVersions)
      .set({ status: decision.to })
      .where(eq(contentVersions.id, version.id));
    await tx.insert(editorialEvents).values({
      actorId: input.actor.id,
      action: `content.${input.action}`,
      itemId: item.id,
      versionId: version.id,
      fromStatus: version.status,
      toStatus: decision.to,
      detail: { locale: version.locale, number: version.number },
    });
    return { ok: true, to: decision.to } as const;
  });
}

export type WriteResult =
  | { ok: true; versionId: string; number: number }
  | {
      ok: false;
      reason:
        | "unknown"
        | "forbidden"
        | "no_source"
        | "invalid_body"
        | "rules_changed"
        | "unchanged";
      detail?: string;
    };

/**
 * Writes a new version of one language from edited texts (back-office form
 * or XLIFF import). The structure always comes from the latest source text,
 * so numbers, images and answers cannot drift. A translation records the
 * source it was made from (F23). Versions are never modified (F24).
 */
export async function writeTexts(
  db: Database,
  input: {
    itemId: string;
    locale: string;
    texts: Record<string, string>;
    actor: Actor;
    /** XLIFF: fingerprint of the source the file was exported from. */
    sourceHash?: string;
    event?: string;
  },
): Promise<WriteResult> {
  const state = await itemState(db, input.itemId);
  if (!state) return { ok: false, reason: "unknown" };
  const { item, source } = state;
  if (!source) return { ok: false, reason: "no_source" };
  const isSource = input.locale === item.sourceLocale;
  if (
    !canWrite(input.actor.grants, {
      isSource,
      scope: state.scope,
      locale: input.locale,
    })
  ) {
    return { ok: false, reason: "forbidden" };
  }
  const own = state.locales.find((l) => l.version.locale === input.locale);
  let body: unknown;
  try {
    body = withTexts(source.body, input.texts);
    parseBody(item.kind, body);
  } catch (error) {
    return {
      ok: false,
      reason: "invalid_body",
      detail: error instanceof Error ? error.message : String(error),
    };
  }
  if (!sameRuleRefs(item.kind, source.body, body)) {
    return { ok: false, reason: "rules_changed" };
  }
  const sourceHash = isSource
    ? null
    : (input.sourceHash ?? contentHash(source.body));
  if (
    own &&
    contentHash(own.version.body) === contentHash(body) &&
    own.version.sourceHash === sourceHash
  ) {
    return { ok: false, reason: "unchanged" };
  }
  return db.transaction(async (tx) => {
    const numbers = await tx
      .select({ number: contentVersions.number })
      .from(contentVersions)
      .where(
        and(
          eq(contentVersions.itemId, item.id),
          eq(contentVersions.locale, input.locale),
        ),
      );
    const number = Math.max(0, ...numbers.map((n) => n.number)) + 1;
    const [row] = await tx
      .insert(contentVersions)
      .values({
        itemId: item.id,
        locale: input.locale,
        number,
        body,
        sourceHash,
        author: "back-office",
        createdBy: input.actor.id,
      })
      .returning({ id: contentVersions.id });
    const versionId = (row as { id: string }).id;
    await tx.insert(editorialEvents).values({
      actorId: input.actor.id,
      action: input.event ?? "content.edit",
      itemId: item.id,
      versionId,
      toStatus: "draft",
      detail: { locale: input.locale, number },
    });
    return { ok: true, versionId, number } as const;
  });
}

/** F24: restores an old version of a language as a new draft. */
export async function restoreContentVersion(
  db: Database,
  input: { versionId: string; actor: Actor },
): Promise<WriteResult> {
  const [old] = await db
    .select()
    .from(contentVersions)
    .where(eq(contentVersions.id, input.versionId));
  if (!old) return { ok: false, reason: "unknown" };
  const state = await itemState(db, old.itemId);
  if (!state) return { ok: false, reason: "unknown" };
  const isSource = old.locale === state.item.sourceLocale;
  if (
    !canWrite(input.actor.grants, {
      isSource,
      scope: state.scope,
      locale: old.locale,
    })
  ) {
    return { ok: false, reason: "forbidden" };
  }
  const planned = restoredVersion(state.versions, old.locale, old.number);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(contentVersions)
      .values({
        itemId: old.itemId,
        ...planned,
        // A restored translation still comes from the same source text.
        sourceHash: old.sourceHash,
        author: "back-office",
        createdBy: input.actor.id,
      })
      .returning({ id: contentVersions.id });
    const versionId = (row as { id: string }).id;
    await tx.insert(editorialEvents).values({
      actorId: input.actor.id,
      action: "content.restore",
      itemId: old.itemId,
      versionId,
      toStatus: "draft",
      detail: { locale: old.locale, number: planned.number, from: old.number },
    });
    return { ok: true, versionId, number: planned.number } as const;
  });
}

/** Texts to show in the edit form: the language's own, else the source's. */
export function editableTexts(
  state: ItemState,
  locale: string,
): { path: string; source: string; text: string }[] {
  if (!state.source) return [];
  const own = state.locales.find((l) => l.version.locale === locale)?.version;
  const ownTexts = new Map(
    (own ? textUnits(own.body) : []).map((u) => [u.path, u.text]),
  );
  return textUnits(state.source.body).map((u) => ({
    path: u.path,
    source: u.text,
    text:
      ownTexts.get(u.path) ??
      (locale === state.item.sourceLocale ? u.text : ""),
  }));
}
