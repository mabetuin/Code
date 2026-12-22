import { and, asc, desc, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  editorialEvents,
  ruleDefinitions,
  ruleVersions,
  rules,
} from "@/db/schema";
import type { RuleValue } from "@/domains/regles/domain/values";
import { RuleScheduleError } from "@/domains/regles/domain/versions";
import {
  listAffectedContents,
  scheduleRuleChange,
  type AffectedContent,
} from "@/domains/regles/infra/rules-repository";
import { checkRuleAction, planRetire, type Refusal } from "../domain/workflow";
import type { Actor } from "./contents-workflow";

type VersionRow = typeof ruleVersions.$inferSelect;

export type RuleWithVersions = {
  id: string;
  key: string;
  label: Record<string, string>;
  unit: string | null;
  versions: VersionRow[];
};

/** F20: every rule of a country with all its dated versions, newest first. */
export async function listRulesOf(
  db: Database,
  country: string,
): Promise<RuleWithVersions[]> {
  const rows = await db
    .select({ rule: rules, labels: ruleDefinitions.labels })
    .from(rules)
    .innerJoin(ruleDefinitions, eq(rules.key, ruleDefinitions.key))
    .where(eq(rules.countryCode, country))
    .orderBy(asc(ruleDefinitions.position), asc(rules.key));
  const versions = await db
    .select({ version: ruleVersions })
    .from(ruleVersions)
    .innerJoin(rules, eq(rules.id, ruleVersions.ruleId))
    .where(eq(rules.countryCode, country))
    .orderBy(desc(ruleVersions.validFrom), desc(ruleVersions.createdAt));
  return rows.map(({ rule, labels }) => ({
    id: rule.id,
    key: rule.key,
    label: labels,
    unit: rule.unit,
    versions: versions
      .map((v) => v.version)
      .filter((v) => v.ruleId === rule.id),
  }));
}

export async function ruleHistory(db: Database, ruleId: string) {
  return db
    .select()
    .from(editorialEvents)
    .where(eq(editorialEvents.ruleId, ruleId))
    .orderBy(desc(editorialEvents.at));
}

export type ScheduleRequest = {
  country: string;
  key: string;
  value: RuleValue | null;
  validFrom: string;
  sourceUrl: string;
  sourceRef: string;
  sourceConsultedAt: string;
};

export type ScheduleOutcome =
  | {
      ok: true;
      versionId: string;
      affected: AffectedContent[];
      translationsSentToReview: number;
    }
  | { ok: false; reason: Refusal | "schedule"; detail?: string };

/** F21 from the back-office: a dated draft, and the list of touched contents. */
export async function scheduleFromBackOffice(
  db: Database,
  input: ScheduleRequest & { actor: Actor },
): Promise<ScheduleOutcome> {
  const decision = checkRuleAction({
    action: "schedule",
    actorId: input.actor.id,
    grants: input.actor.grants,
    status: null,
    country: input.country,
    creatorId: null,
    hasValue: input.value !== null,
  });
  if (!decision.ok) return decision;
  const [rule] = await db
    .select({ id: rules.id })
    .from(rules)
    .where(and(eq(rules.countryCode, input.country), eq(rules.key, input.key)));
  if (!rule)
    return { ok: false, reason: "schedule", detail: "Règle inconnue." };
  try {
    const result = await scheduleRuleChange(db, {
      countryCode: input.country,
      key: input.key,
      value: input.value,
      validFrom: input.validFrom,
      sourceUrl: input.sourceUrl,
      sourceRef: input.sourceRef,
      sourceConsultedAt: input.sourceConsultedAt,
      author: "back-office",
      createdBy: input.actor.id,
    });
    await db.insert(editorialEvents).values({
      actorId: input.actor.id,
      action: "rule.schedule",
      ruleId: rule.id,
      versionId: result.versionId,
      toStatus: "draft",
      detail: {
        validFrom: input.validFrom,
        value: input.value,
        affected: result.affected.length,
        translationsSentToReview: result.translationsSentToReview,
      },
    });
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof RuleScheduleError) {
      return { ok: false, reason: "schedule", detail: error.message };
    }
    throw error;
  }
}

export type RuleActionOutcome =
  { ok: true; to: string } | { ok: false; reason: Refusal | "unknown" };

/** Validation by another expert of the country, or retirement (F22). */
export async function applyRuleAction(
  db: Database,
  input: { versionId: string; action: "validate" | "retire"; actor: Actor },
): Promise<RuleActionOutcome> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ version: ruleVersions, country: rules.countryCode })
      .from(ruleVersions)
      .innerJoin(rules, eq(rules.id, ruleVersions.ruleId))
      .where(eq(ruleVersions.id, input.versionId))
      .for("update");
    if (!row) return { ok: false, reason: "unknown" } as const;
    const { version } = row;
    const decision = checkRuleAction({
      action: input.action,
      actorId: input.actor.id,
      grants: input.actor.grants,
      status: version.status,
      country: row.country,
      creatorId: version.createdBy,
      hasValue: version.value !== null,
    });
    if (!decision.ok) return decision;
    if (input.action === "retire") {
      const siblings = await tx
        .select()
        .from(ruleVersions)
        .where(eq(ruleVersions.ruleId, version.ruleId));
      const { reopen } = planRetire(siblings, version.id);
      if (reopen) {
        await tx
          .update(ruleVersions)
          .set({ validTo: reopen.validTo })
          .where(eq(ruleVersions.id, reopen.id));
      }
    }
    await tx
      .update(ruleVersions)
      .set({ status: decision.to })
      .where(eq(ruleVersions.id, version.id));
    await tx.insert(editorialEvents).values({
      actorId: input.actor.id,
      action: `rule.${input.action}`,
      ruleId: version.ruleId,
      versionId: version.id,
      fromStatus: version.status,
      toStatus: decision.to,
    });
    return { ok: true, to: decision.to } as const;
  });
}

export { listAffectedContents };
