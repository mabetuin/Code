import { and, asc, count, desc, eq, gte, lt } from "drizzle-orm";
import type { Database } from "@/db/client";
import { adPlacements, adReports, adSettings } from "@/db/schema";
import type { UserRow } from "@/domains/comptes/infra/accounts-repository";
import { rateDecision } from "@/domains/editorial/domain/reports";
import { sourceHashOf } from "@/domains/editorial/infra/reports-repository";
import {
  BLOCKED_CATEGORIES,
  DEFAULT_SETTINGS,
  adDecision,
  maxSlots,
  placementSchema,
  settingsSchema,
  type AdDecision,
  type AdSettings,
  type Audience,
  type PageType,
  type Placement,
} from "../domain/policy";
import type { AdReportInput } from "../domain/reports";

const HOUR_MS = 60 * 60 * 1000;

/** Read on every request: switching off takes effect at once (F37). */
export async function loadSettings(db: Database): Promise<AdSettings> {
  const [row] = await db.select().from(adSettings).where(eq(adSettings.id, 1));
  if (!row) return DEFAULT_SETTINGS;
  const parsed = settingsSchema.safeParse({
    enabled: row.enabled,
    provider: row.provider,
    adsenseClient: row.adsenseClient,
    cmp: row.cmp,
    cmpScriptUrl: row.cmpScriptUrl,
    blockedCategories: row.blockedCategories.filter((c) =>
      BLOCKED_CATEGORIES.some((b) => b.code === c),
    ),
  });
  // A row that no longer validates switches advertising off rather than guessing.
  return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS, enabled: false };
}

export async function saveSettings(
  db: Database,
  settings: AdSettings,
  updatedBy: string,
): Promise<void> {
  const values = { ...settings, updatedBy, updatedAt: new Date() };
  await db
    .insert(adSettings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: adSettings.id, set: values });
}

export async function listPlacements(
  db: Database,
): Promise<(Placement & { id: string })[]> {
  const rows = await db
    .select()
    .from(adPlacements)
    .orderBy(asc(adPlacements.pageType), asc(adPlacements.slot));
  return rows.flatMap((r) => {
    const parsed = placementSchema.safeParse(r);
    return parsed.success ? [{ id: r.id, ...parsed.data }] : [];
  });
}

/** Adds or replaces the placement of a slot for a country and language. */
export async function savePlacement(db: Database, placement: Placement) {
  const values = { ...placement, updatedAt: new Date() };
  await db
    .insert(adPlacements)
    .values(values)
    .onConflictDoUpdate({
      target: [
        adPlacements.pageType,
        adPlacements.slot,
        adPlacements.country,
        adPlacements.locale,
      ],
      set: {
        adUnit: values.adUnit,
        enabled: values.enabled,
        updatedAt: values.updatedAt,
      },
    });
}

export async function deletePlacement(db: Database, id: string) {
  await db.delete(adPlacements).where(eq(adPlacements.id, id));
}

export function audienceOf(user: Pick<UserRow, "ageBand"> | null): Audience {
  return user
    ? { kind: "account", ageBand: user.ageBand }
    : { kind: "anonymous" };
}

/** The decision for every slot of a page, computed before anything is loaded. */
export async function slotDecisions(
  db: Database,
  input: {
    pageType: PageType;
    country: string | null;
    locale: string;
    audience: Audience;
  },
): Promise<AdDecision[]> {
  const slots = maxSlots(input.pageType);
  if (slots === 0) return [];
  const settings = await loadSettings(db);
  if (!settings.enabled) return [];
  const placements = await listPlacements(db);
  return Array.from({ length: slots }, (_, i) =>
    adDecision({
      settings,
      placements,
      where: {
        pageType: input.pageType,
        slot: i + 1,
        country: input.country,
        locale: input.locale,
      },
      audience: input.audience,
    }),
  );
}

export async function submitAdReport(
  db: Database,
  input: AdReportInput & { address: string; now?: Date },
): Promise<{ ok: true } | { ok: false; reason: "too_many" | "busy" }> {
  const now = input.now ?? new Date();
  await db
    .update(adReports)
    .set({ sourceHash: null })
    .where(lt(adReports.createdAt, new Date(now.getTime() - 24 * HOUR_MS)));
  const sourceHash = await sourceHashOf(db, input.address, now);
  const since = new Date(now.getTime() - HOUR_MS);
  const [fromSource] = await db
    .select({ n: count() })
    .from(adReports)
    .where(
      and(
        eq(adReports.sourceHash, sourceHash),
        gte(adReports.createdAt, since),
      ),
    );
  const [total] = await db
    .select({ n: count() })
    .from(adReports)
    .where(gte(adReports.createdAt, since));
  const decision = rateDecision({
    fromSource: fromSource?.n ?? 0,
    total: total?.n ?? 0,
  });
  if (decision !== "ok") return { ok: false, reason: decision };
  await db.insert(adReports).values({
    pagePath: input.pagePath,
    slot: input.slot,
    reason: input.reason,
    message: input.message === "" ? null : input.message,
    sourceHash,
    createdAt: now,
  });
  return { ok: true };
}

export async function listAdReports(db: Database) {
  return db
    .select({
      id: adReports.id,
      pagePath: adReports.pagePath,
      slot: adReports.slot,
      reason: adReports.reason,
      message: adReports.message,
      createdAt: adReports.createdAt,
    })
    .from(adReports)
    .orderBy(desc(adReports.createdAt))
    .limit(200);
}
