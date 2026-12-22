"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import { PILOT_TIME_ZONE, isoDateIn } from "@/domains/regles/domain/dates";
import type { ProgressEntry } from "../domain/progress";

/**
 * Progress (F31, F32) and game preferences, kept in this browser without an
 * account, like the review deck. One history per country, capped.
 */
const MAX_ENTRIES = 3000;
const SOURCES = ["practice", "review", "placement", "scene", "exam"] as const;
const entriesSchema = z.array(
  z.object({
    itemId: z.string(),
    theme: z.string(),
    correct: z.boolean(),
    date: z.string(),
    source: z.enum(SOURCES),
  }),
);
const prefsSchema = z.object({
  game: z.boolean().default(true),
  sounds: z.boolean().default(true),
  animations: z.boolean().default(true),
});
export type Prefs = z.infer<typeof prefsSchema>;

const EMPTY: ProgressEntry[] = [];
const DEFAULT_PREFS: Prefs = { game: true, sounds: true, animations: true };
const progressKey = (country: string) => `code-route:progress:v1:${country}`;
const PREFS_KEY = "code-route:prefs:v1";

const listeners = new Set<() => void>();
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

function readProgress(country: string): ProgressEntry[] {
  return cached(
    progressKey(country),
    (raw) => entriesSchema.parse(JSON.parse(raw)),
    EMPTY,
  );
}

function readPrefs(): Prefs {
  return cached(
    PREFS_KEY,
    (raw) => prefsSchema.parse(JSON.parse(raw)),
    DEFAULT_PREFS,
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function notify() {
  for (const listener of listeners) listener();
}

export function useProgress(country: string): ProgressEntry[] {
  return useSyncExternalStore(
    subscribe,
    () => readProgress(country),
    () => EMPTY,
  );
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, readPrefs, () => DEFAULT_PREFS);
}

export function setPref(name: keyof Prefs, value: boolean) {
  window.localStorage.setItem(
    PREFS_KEY,
    JSON.stringify({ ...readPrefs(), [name]: value }),
  );
  notify();
}

export function recordProgress(
  country: string,
  source: ProgressEntry["source"],
  results: readonly { id: string; theme: string; correct: boolean }[],
) {
  const date = isoDateIn(PILOT_TIME_ZONE, new Date());
  const next = [
    ...readProgress(country),
    ...results.map((r) => ({
      itemId: r.id,
      theme: r.theme,
      correct: r.correct,
      date,
      source,
    })),
  ].slice(-MAX_ENTRIES);
  window.localStorage.setItem(progressKey(country), JSON.stringify(next));
  notify();
}
