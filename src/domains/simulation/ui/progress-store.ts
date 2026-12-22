"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import {
  MAX_ENTRIES,
  MAX_EXAMS,
  examResultSchema,
  progressEntrySchema,
  type ExamResult,
} from "@/domains/comptes/domain/sync";
import { PILOT_TIME_ZONE, isoDateIn } from "@/domains/regles/domain/dates";
import type { ProgressEntry } from "../domain/progress";

/**
 * Progress (F31, F32, F14), mock exam results and game preferences, kept in
 * this browser; with an account, also on the server (comptes/ui/sync.ts).
 * One history per country, capped.
 */
const entriesSchema = z.array(progressEntrySchema);
const examsSchema = z.array(examResultSchema);
const prefsSchema = z.object({
  game: z.boolean().default(true),
  sounds: z.boolean().default(true),
  animations: z.boolean().default(true),
  /** Time of the last change, so that the newest copy wins between devices. */
  at: z.number().int().nonnegative().default(0),
});
export type Prefs = z.infer<typeof prefsSchema>;

const EMPTY: ProgressEntry[] = [];
const NO_EXAMS: ExamResult[] = [];
const DEFAULT_PREFS: Prefs = {
  game: true,
  sounds: true,
  animations: true,
  at: 0,
};
export const progressKey = (country: string) =>
  `code-route:progress:v1:${country}`;
export const examsKey = (country: string) => `code-route:exams:v1:${country}`;
export const PREFS_KEY = "code-route:prefs:v1";
/** Fired on this page whenever a learner store changes (other tabs get "storage"). */
export const STORE_EVENT = "code-route:store";

const cache = new Map<string, { raw: string | null; value: unknown }>();

function cached<T>(key: string, parse: (raw: string) => T, fallback: T): T {
  const raw = window.localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value = fallback;
  if (raw) {
    try {
      value = parse(raw);
    } catch {
      value = fallback; // corrupted or older format: start again
    }
  }
  cache.set(key, { raw, value });
  return value;
}

export function readProgress(country: string): ProgressEntry[] {
  return cached(
    progressKey(country),
    (raw) => entriesSchema.parse(JSON.parse(raw)),
    EMPTY,
  );
}

export function readExams(country: string): ExamResult[] {
  return cached(
    examsKey(country),
    (raw) => examsSchema.parse(JSON.parse(raw)),
    NO_EXAMS,
  );
}

export function readPrefs(): Prefs {
  return cached(
    PREFS_KEY,
    (raw) => prefsSchema.parse(JSON.parse(raw)),
    DEFAULT_PREFS,
  );
}

export function subscribeStores(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(STORE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(STORE_EVENT, listener);
  };
}

/** Tells every store on this page, and the account sync, that something changed. */
export function notifyStores(
  detail: { country?: string; sync?: boolean } = {},
) {
  window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail }));
}

export function useProgress(country: string): ProgressEntry[] {
  return useSyncExternalStore(
    subscribeStores,
    () => readProgress(country),
    () => EMPTY,
  );
}

export function useExams(country: string): ExamResult[] {
  return useSyncExternalStore(
    subscribeStores,
    () => readExams(country),
    () => NO_EXAMS,
  );
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribeStores, readPrefs, () => DEFAULT_PREFS);
}

export function setPref(
  name: "game" | "sounds" | "animations",
  value: boolean,
) {
  window.localStorage.setItem(
    PREFS_KEY,
    JSON.stringify({ ...readPrefs(), [name]: value, at: Date.now() }),
  );
  notifyStores({ sync: true });
}

export function recordProgress(
  country: string,
  source: ProgressEntry["source"],
  results: readonly { id: string; theme: string; correct: boolean }[],
) {
  const date = isoDateIn(PILOT_TIME_ZONE, new Date());
  const at = Date.now();
  const next = [
    ...readProgress(country),
    ...results.map((r) => ({
      itemId: r.id,
      theme: r.theme,
      correct: r.correct,
      date,
      source,
      at,
    })),
  ].slice(-MAX_ENTRIES);
  window.localStorage.setItem(progressKey(country), JSON.stringify(next));
  notifyStores({ country, sync: true });
}

/** F14: mock exam results count in the readiness indicator. */
export function recordExam(country: string, passed: boolean) {
  const next = [
    ...readExams(country),
    {
      at: Date.now(),
      date: isoDateIn(PILOT_TIME_ZONE, new Date()),
      passed,
    },
  ].slice(-MAX_EXAMS);
  window.localStorage.setItem(examsKey(country), JSON.stringify(next));
  notifyStores({ country, sync: true });
}
