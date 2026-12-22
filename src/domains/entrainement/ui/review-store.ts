"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import { PILOT_TIME_ZONE, isoDateIn } from "@/domains/regles/domain/dates";
import { recordProgress } from "@/domains/simulation/ui/progress-store";
import { recordReview, type ReviewDeck } from "../domain/review";

/**
 * F06 storage without an account: the review deck lives in this browser's
 * localStorage, one deck per country. Phase 5 will let a learner keep it in
 * an account.
 */
const deckSchema = z.record(
  z.string(),
  z.object({ box: z.number().int().min(1), due: z.string() }),
);
const EMPTY: ReviewDeck = {};
const keyFor = (country: string) => `code-route:review:v1:${country}`;
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; deck: ReviewDeck }>();

function read(country: string): ReviewDeck {
  const raw = window.localStorage.getItem(keyFor(country));
  const cached = cache.get(country);
  if (cached && cached.raw === raw) return cached.deck;
  let deck: ReviewDeck = EMPTY;
  if (raw) {
    try {
      deck = deckSchema.parse(JSON.parse(raw));
    } catch {
      deck = EMPTY; // corrupted or older format: start again
    }
  }
  cache.set(country, { raw, deck });
  return deck;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function todayLocal(): string {
  return isoDateIn(PILOT_TIME_ZONE, new Date());
}

export function useReviewDeck(country: string): ReviewDeck {
  return useSyncExternalStore(
    subscribe,
    () => read(country),
    () => EMPTY,
  );
}

/** Records answers in the review deck and in the progress history (F31). */
export function saveAnswers(
  country: string,
  source: "practice" | "placement" | "exam",
  results: readonly { id: string; theme: string; correct: boolean }[],
) {
  recordProgress(country, source, results);
  const today = todayLocal();
  let deck = read(country);
  for (const r of results) deck = recordReview(deck, r.id, r.correct, today);
  window.localStorage.setItem(keyFor(country), JSON.stringify(deck));
  for (const listener of listeners) listener();
}
