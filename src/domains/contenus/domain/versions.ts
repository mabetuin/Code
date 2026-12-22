import { createHash } from "node:crypto";
import type { AppEnv } from "@/env";

export type ContentStatus =
  | "draft"
  | "in_review"
  | "to_review"
  /** Translation read by a native reviewer, awaiting the expert (phase 6). */
  | "reviewed"
  | "validated"
  | "published"
  | "archived";

export type Version = {
  id: string;
  locale: string;
  number: number;
  status: ContentStatus;
  body: unknown;
  sourceHash: string | null;
};

export class RestoreError extends Error {
  override name = "RestoreError";
}

/**
 * Non-negotiable rule 2: production serves only published content. Other
 * environments show drafts too, under the "demonstration" banner.
 */
export function servableStatuses(appEnv: AppEnv): readonly ContentStatus[] {
  return appEnv === "production"
    ? ["published"]
    : ["draft", "in_review", "to_review", "reviewed", "validated", "published"];
}

export function servableVersion<V extends Version>(
  versions: readonly V[],
  locale: string,
  appEnv: AppEnv,
): V | null {
  const allowed = servableStatuses(appEnv);
  let best: V | null = null;
  for (const v of versions) {
    if (v.locale !== locale || !allowed.includes(v.status)) continue;
    if (!best || v.number > best.number) best = v;
  }
  return best;
}

/** Requested language, else English, else the source language. */
export function chooseLocale(
  available: readonly string[],
  requested: string,
  sourceLocale: string,
): string | null {
  for (const candidate of [requested, "en", sourceLocale]) {
    if (available.includes(candidate)) return candidate;
  }
  return available[0] ?? null;
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, stable((value as Record<string, unknown>)[k])]),
    );
  }
  return value;
}

/** Fingerprint of a text body, independent of key order. */
export function contentHash(body: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(stable(body)))
    .digest("hex");
}

/** F23: a translation is stale when made from another source text. */
export function isStale(translation: Version, sourceBody: unknown): boolean {
  return translation.sourceHash !== contentHash(sourceBody);
}

export function latestPerLocale<V extends Version>(
  versions: readonly V[],
): Map<string, V> {
  const latest = new Map<string, V>();
  for (const v of versions) {
    const current = latest.get(v.locale);
    if (!current || v.number > current.number) latest.set(v.locale, v);
  }
  return latest;
}

/**
 * F21: latest translations that must go back to review after a rule change.
 * A published translation stays online: the rule is cited by its key, so
 * the new value appears by itself on its date, and the change is listed to
 * the editors when it is scheduled.
 */
export function translationsToReview<V extends Version>(
  versions: readonly V[],
  sourceLocale: string,
): V[] {
  return [...latestPerLocale(versions).values()].filter(
    (v) =>
      v.locale !== sourceLocale &&
      v.status !== "archived" &&
      v.status !== "published" &&
      v.status !== "to_review",
  );
}

/** F24: restoring copies an old version into a new draft; nothing is erased. */
export function restoredVersion(
  versions: readonly Version[],
  locale: string,
  number: number,
): {
  locale: string;
  number: number;
  status: "draft";
  body: unknown;
  restoredFromId: string;
} {
  const sameLocale = versions.filter((v) => v.locale === locale);
  const source = sameLocale.find((v) => v.number === number);
  if (!source) {
    throw new RestoreError(
      `Version ${number} introuvable pour la langue ${locale}.`,
    );
  }
  const next = Math.max(...sameLocale.map((v) => v.number)) + 1;
  return {
    locale,
    number: next,
    status: "draft",
    body: source.body,
    restoredFromId: source.id,
  };
}
