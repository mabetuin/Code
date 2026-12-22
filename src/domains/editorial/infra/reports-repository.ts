import { createHash, randomBytes } from "node:crypto";
import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  or,
} from "drizzle-orm";
import type { Database } from "@/db/client";
import { editorialEvents, errorReports, reportSalts } from "@/db/schema";
import { hashToken, newToken } from "@/domains/comptes/infra/tokens";
import { scopeOfCountry, type Grant } from "../domain/roles";
import {
  canRespond,
  checkReportUpdate,
  rateDecision,
  scopeOfPage,
  type ReportInput,
  type ReportStatus,
} from "../domain/reports";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * The sender's address is never stored: only a hash salted with a random
 * value of the day, kept one day for the rate limit, then erased with the
 * salt itself.
 */
export async function sourceHashOf(db: Database, address: string, now: Date) {
  const day = now.toISOString().slice(0, 10);
  await db
    .insert(reportSalts)
    .values({ day, salt: randomBytes(32).toString("hex") })
    .onConflictDoNothing();
  const [row] = await db
    .select()
    .from(reportSalts)
    .where(eq(reportSalts.day, day));
  return createHash("sha256")
    .update(`${row?.salt ?? ""}:${address}`)
    .digest("hex");
}

async function forgetOldSources(db: Database, now: Date) {
  const limit = new Date(now.getTime() - DAY_MS);
  await db
    .update(errorReports)
    .set({ sourceHash: null })
    .where(lt(errorReports.createdAt, limit));
  await db
    .delete(reportSalts)
    .where(
      lt(
        reportSalts.day,
        new Date(now.getTime() - 2 * DAY_MS).toISOString().slice(0, 10),
      ),
    );
}

export type SubmitResult =
  { ok: true; token: string } | { ok: false; reason: "too_many" | "busy" };

export async function submitReport(
  db: Database,
  input: ReportInput & { address: string; now?: Date },
): Promise<SubmitResult> {
  const now = input.now ?? new Date();
  await forgetOldSources(db, now);
  const sourceHash = await sourceHashOf(db, input.address, now);
  const since = new Date(now.getTime() - HOUR_MS);
  const [fromSource] = await db
    .select({ n: count() })
    .from(errorReports)
    .where(
      and(
        eq(errorReports.sourceHash, sourceHash),
        gte(errorReports.createdAt, since),
      ),
    );
  const [total] = await db
    .select({ n: count() })
    .from(errorReports)
    .where(gte(errorReports.createdAt, since));
  const decision = rateDecision({
    fromSource: fromSource?.n ?? 0,
    total: total?.n ?? 0,
  });
  if (decision !== "ok") return { ok: false, reason: decision };
  const token = newToken();
  const { locale, country } = scopeOfPage(input.pagePath);
  await db.insert(errorReports).values({
    tokenHash: hashToken(token),
    pagePath: input.pagePath,
    locale,
    countryCode: country,
    category: input.category,
    message: input.message,
    sourceHash,
    createdAt: now,
  });
  return { ok: true, token };
}

/** What the visitor sees with their token: never who answered. */
export async function reportByToken(db: Database, token: string) {
  const [row] = await db
    .select({
      pagePath: errorReports.pagePath,
      category: errorReports.category,
      message: errorReports.message,
      status: errorReports.status,
      answer: errorReports.answer,
      answeredAt: errorReports.answeredAt,
      createdAt: errorReports.createdAt,
    })
    .from(errorReports)
    .where(eq(errorReports.tokenHash, hashToken(token)));
  return row ?? null;
}

function scopeFilter(grants: readonly Grant[]) {
  const scopes = [
    ...new Set(
      grants
        .filter((g) => g.role === "author" || g.role === "expert")
        .map((g) => g.country as string),
    ),
  ];
  const countries = scopes.filter((s) => s !== "eu");
  const conditions = [
    countries.length > 0
      ? inArray(errorReports.countryCode, countries)
      : undefined,
    scopes.includes("eu") ? isNull(errorReports.countryCode) : undefined,
  ].filter((c) => c !== undefined);
  return conditions.length === 0 ? null : or(...conditions);
}

/** Reports the actor may answer, open ones first. */
export async function listReports(db: Database, grants: readonly Grant[]) {
  const where = scopeFilter(grants);
  if (!where) return [];
  return db
    .select({
      id: errorReports.id,
      pagePath: errorReports.pagePath,
      locale: errorReports.locale,
      countryCode: errorReports.countryCode,
      category: errorReports.category,
      message: errorReports.message,
      status: errorReports.status,
      answer: errorReports.answer,
      createdAt: errorReports.createdAt,
    })
    .from(errorReports)
    .where(where)
    .orderBy(desc(errorReports.createdAt));
}

export async function reportById(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(errorReports)
    .where(eq(errorReports.id, id));
  return row ?? null;
}

export type AnswerResult =
  | { ok: true }
  | {
      ok: false;
      reason:
        "unknown" | "forbidden" | "invalid_transition" | "answer_required";
    };

export async function answerReport(
  db: Database,
  input: {
    reportId: string;
    status: ReportStatus;
    answer: string;
    actor: { id: string; grants: readonly Grant[] };
  },
): Promise<AnswerResult> {
  const report = await reportById(db, input.reportId);
  if (!report) return { ok: false, reason: "unknown" };
  if (!canRespond(input.actor.grants, report.countryCode)) {
    return { ok: false, reason: "forbidden" };
  }
  const problem = checkReportUpdate(report.status, input.status, input.answer);
  if (problem) return { ok: false, reason: problem };
  const answer =
    input.answer.trim() === "" ? report.answer : input.answer.trim();
  await db
    .update(errorReports)
    .set({
      status: input.status,
      answer,
      answeredBy: input.actor.id,
      answeredAt: new Date(),
    })
    .where(eq(errorReports.id, report.id));
  await db.insert(editorialEvents).values({
    actorId: input.actor.id,
    action: "report.answer",
    fromStatus: report.status,
    toStatus: input.status,
    detail: { reportId: report.id, scope: scopeOfCountry(report.countryCode) },
  });
  return { ok: true };
}
