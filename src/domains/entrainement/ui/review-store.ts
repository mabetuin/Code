"use client";

import { useSyncExternalStore } from "react";
import { reviewDeckSchema } from "@/domains/comptes/domain/sync";
import { PILOT_TIME_ZONE, isoDateIn } from "@/domains/regles/domain/dates";
import {
  notifyStores,
  recordProgress,
  subscribeStores,
} from "@/domains/simulation/ui/progress-store";
import { recordReview, type ReviewDeck } from "../domain/review";

/**
 * F06 storage: the review deck lives in this browser's localStorage, one deck
 * per country; with an account it is rebuilt from the synchronised answers.
 */
const EMPTY: ReviewDeck = {};
export const deckKey = (country: string) => `code-route:review:v1:${country}`;
const cache = new Map<string, { raw: string | null; deck: ReviewDeck }>();

export function readDeck(country: string): ReviewDeck {
  const raw = window.localStorage.getItem(deckKey(country));
  const cached = cache.get(country);
  if (cached && cached.raw === raw) return cached.deck;
  let deck: ReviewDeck = EMPTY;
  if (raw) {
    try {
      deck = reviewDeckSchema.parse(JSON.parse(raw));
    } catch {
      deck = EMPTY; // corrupted or older format: start again
    }
  }
  cache.set(country, { raw, deck });
  return deck;
}

export function todayLocal(): string {
  return isoDateIn(PILOT_TIME_ZONE, new Date());
}

export function useReviewDeck(country: string): ReviewDeck {
  return useSyncExternalStore(
    subscribeStores,
    () => readDeck(country),
    () => EMPTY,
  );
}

/** Records answers in the review deck and in the progress history (F31). */
export function saveAnswers(
  country: string,
  source: "practice" | "placement" | "exam",
  results: readonly { id: string; theme: string; correct: boolean }[],
) {
  const today = todayLocal();
  let deck = readDeck(country);
  for (const r of results) deck = recordReview(deck, r.id, r.correct, today);
  window.localStorage.setItem(deckKey(country), JSON.stringify(deck));
  recordProgress(country, source, results);
  notifyStores({ country });
}
