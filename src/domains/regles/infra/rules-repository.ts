import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  contentItems,
  contentRuleRefs,
  contentVersions,
  ruleDefinitions,
  ruleVersions,
  rules,
} from "@/db/schema";
import { translationsToReview } from "@/domains/contenus/domain/versions";
import type { AppEnv } from "@/env";
import { parseRuleValue, type RuleValue } from "../domain/values";
import {
  applicableVersion,
  planNewVersion,
  upcomingVersion,
  type RuleMode,
} from "../domain/versions";

export function ruleModeFor(appEnv: AppEnv): RuleMode {
  return appEnv === "production" ? "production" : "preview";
}

export type RuleInForce = {
  ruleId: string;
  key: string;
  label: Record<string, string>;
  unit: string | null;
  value: RuleValue | null;
  note: Record<string, string> | null;
  sourceUrl: string;
  sourceRef: string;
  sourceConsultedAt: string;
  validFrom: string | null;
  upcoming: { value: RuleValue | null; validFrom: string } | null;
};

/** Rules of a country in force on `date`, in definition order. */
export async function loadRulesInForce(
  db: Database,
  countryCode: string,
  date: string,
  mode: RuleMode,
): Promise<RuleInForce[]> {
  const rows = await db
    .select({ rule: rules, labels: ruleDefinitions.labels })
    .from(rules)
    .innerJoin(ruleDefinitions, eq(rules.key, ruleDefinitions.key))
    .where(eq(rules.countryCode, countryCode))
    .orderBy(ruleDefinitions.position, ruleDefinitions.key);
  if (rows.length === 0) return [];

  const versions = await db
    .select()
    .from(ruleVersions)
    .where(
      inArray(
        ruleVersions.ruleId,
        rows.map((r) => r.rule.id),
      ),
    );

  const result: RuleInForce[] = [];
  for (const { rule, labels } of rows) {
    const own = versions.filter((v) => v.ruleId === rule.id);
    const current = applicableVersion(own, date, mode);
    if (!current) continue;
    const next = upcomingVersion(own, date, mode);
    result.push({
      ruleId: rule.id,
      key: rule.key,
      label: labels,
      unit: rule.unit,
      value: parseRuleValue(current.value),
      note: current.note ?? null,
      sourceUrl: current.sourceUrl,
      sourceRef: current.sourceRef,
      sourceConsultedAt: current.sourceConsultedAt,
      validFrom: current.validFrom,
      upcoming:
        next && next.validFrom
          ? { value: parseRuleValue(next.value), validFrom: next.validFrom }
          : null,
    });
  }
  return result;
}

export type ScheduleInput = {
  countryCode: string;
  key: string;
  value: RuleValue | null;
  validFrom: string;
  sourceUrl: string;
  sourceRef: string;
  sourceConsultedAt: string;
  note?: Record<string, string>;
  author: string;
  /** Back-office account scheduling the change (F22). */
  createdBy?: string;
};

export type AffectedContent = {
  itemId: string;
  kind: string;
  slug: string;
  countryCode: string | null;
};

export type ScheduleResult = {
  versionId: string;
  affected: AffectedContent[];
  translationsSentToReview: number;
};

/**
 * F21: schedules a new dated value. The previous version is closed on the
 * start date, every content that refers to the rule is listed, and their
 * translations go back to "to review". The new value is a draft until an
 * expert validates it.
 */
export async function scheduleRuleChange(
  db: Database,
  input: ScheduleInput,
): Promise<ScheduleResult> {
  return db.transaction(async (tx) => {
    const [rule] = await tx
      .select()
      .from(rules)
      .where(
        and(eq(rules.countryCode, input.countryCode), eq(rules.key, input.key)),
      );
    if (!rule) {
      throw new Error(`Règle inconnue : ${input.countryCode} ${input.key}`);
    }
    const existing = await tx
      .select()
      .from(ruleVersions)
      .where(eq(ruleVersions.ruleId, rule.id));
    const plan = planNewVersion(existing, input.validFrom);
    if (plan.close) {
      await tx
        .update(ruleVersions)
        .set({ validTo: plan.close.validTo })
        .where(eq(ruleVersions.id, plan.close.id));
    }
    const [created] = await tx
      .insert(ruleVersions)
      .values({
        ruleId: rule.id,
        value: input.value,
        note: input.note ?? null,
        sourceUrl: input.sourceUrl,
        sourceRef: input.sourceRef,
        sourceConsultedAt: input.sourceConsultedAt,
        validFrom: input.validFrom,
        status: "draft",
        author: input.author,
        createdBy: input.createdBy ?? null,
      })
      .returning({ id: ruleVersions.id });

    const affected = await listAffectedContents(tx, rule.id);
    let sent = 0;
    for (const item of affected) {
      const [meta] = await tx
        .select({ sourceLocale: contentItems.sourceLocale })
        .from(contentItems)
        .where(eq(contentItems.id, item.itemId));
      const versions = await tx
        .select()
        .from(contentVersions)
        .where(eq(contentVersions.itemId, item.itemId));
      const toReview = translationsToReview(versions, meta?.sourceLocale ?? "");
      if (toReview.length > 0) {
        await tx
          .update(contentVersions)
          .set({ status: "to_review" })
          .where(
            inArray(
              contentVersions.id,
              toReview.map((v) => v.id),
            ),
          );
        sent += toReview.length;
      }
    }
    return {
      versionId: (created as { id: string }).id,
      affected,
      translationsSentToReview: sent,
    };
  });
}

type Queryable = Pick<Database, "select">;

/** Every content item that refers to the rule (F21). */
export async function listAffectedContents(
  db: Queryable,
  ruleId: string,
): Promise<AffectedContent[]> {
  return db
    .select({
      itemId: contentItems.id,
      kind: contentItems.kind,
      slug: contentItems.slug,
      countryCode: contentItems.countryCode,
    })
    .from(contentRuleRefs)
    .innerJoin(contentItems, eq(contentRuleRefs.itemId, contentItems.id))
    .where(eq(contentRuleRefs.ruleId, ruleId))
    .orderBy(contentItems.kind, contentItems.slug);
}
