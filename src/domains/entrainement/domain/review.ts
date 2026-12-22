import { addDays } from "@/domains/regles/domain/dates";

/**
 * F06: spaced review of mistakes, Leitner-style. A missed question enters box
 * 1, due at once. Each right answer moves it up one box and pushes the next
 * review further (1, 3, 7, 14 days); right in the last box, it is retired.
 * A new mistake sends it back to box 1. Explainable, no machine learning.
 */
export type ReviewCard = { box: number; due: string };
export type ReviewDeck = Record<string, ReviewCard>;

/** Days before the next review when a card reaches box n (index = box). */
const INTERVALS = [0, 0, 1, 3, 7, 14] as const;
const LAST_BOX = INTERVALS.length - 1;

export function recordReview(
  deck: ReviewDeck,
  questionId: string,
  correct: boolean,
  today: string,
): ReviewDeck {
  const card = deck[questionId];
  if (!correct) return { ...deck, [questionId]: { box: 1, due: today } };
  if (!card) return deck;
  if (card.box >= LAST_BOX) {
    const rest = { ...deck };
    delete rest[questionId];
    return rest;
  }
  const box = card.box + 1;
  return {
    ...deck,
    [questionId]: { box, due: addDays(today, INTERVALS[box] as number) },
  };
}

/** Questions due on `today`, most overdue first. */
export function dueCards(deck: ReviewDeck, today: string): string[] {
  return Object.entries(deck)
    .filter(([, card]) => card.due <= today)
    .sort(([, a], [, b]) => a.due.localeCompare(b.due))
    .map(([id]) => id);
}
