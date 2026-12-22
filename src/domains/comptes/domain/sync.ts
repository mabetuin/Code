import { z } from "zod";
import {
  recordReview,
  type ReviewDeck,
} from "@/domains/entrainement/domain/review";
import type { ProgressEntry } from "@/domains/simulation/domain/progress";

/**
 * What a learner keeps for one country, in the browser and, with an account,
 * on the server: answers (F31, F14), review deck (F06) and mock exam results.
 * Two copies are merged without losing an answer, whatever the order.
 */
export const MAX_ENTRIES = 3000;
export const MAX_EXAMS = 50;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const SOURCES = ["practice", "review", "placement", "scene", "exam"] as const;
/** Answers that move the review deck (scene decisions are not questions). */
const DECK_SOURCES = new Set<string>([
  "practice",
  "review",
  "placement",
  "exam",
]);

export const progressEntrySchema = z.object({
  itemId: z.string().max(200),
  theme: z.string().max(40),
  correct: z.boolean(),
  date: isoDate,
  source: z.enum(SOURCES),
  at: z.number().int().nonnegative().optional(),
});

export const reviewDeckSchema = z.record(
  z.string().max(200),
  z.object({ box: z.number().int().min(1).max(5), due: isoDate }),
);

export const examResultSchema = z.object({
  at: z.number().int().nonnegative(),
  date: isoDate,
  passed: z.boolean(),
});
export type ExamResult = z.infer<typeof examResultSchema>;

export const learnerSnapshotSchema = z.object({
  entries: z.array(progressEntrySchema).max(MAX_ENTRIES),
  deck: reviewDeckSchema,
  exams: z.array(examResultSchema).max(MAX_EXAMS),
});
export type LearnerSnapshot = z.infer<typeof learnerSnapshotSchema>;

export const prefsSchema = z.object({
  game: z.boolean(),
  sounds: z.boolean(),
  animations: z.boolean(),
  /** When they were last changed (ms since 1970). */
  at: z.number().int().nonnegative(),
});
export type SyncedPrefs = z.infer<typeof prefsSchema>;

export function emptySnapshot(): LearnerSnapshot {
  return { entries: [], deck: {}, exams: [] };
}

const entryKey = (e: ProgressEntry) =>
  [e.itemId, e.source, e.date, e.at ?? "", e.correct].join("|");

function byTime(a: ProgressEntry, b: ProgressEntry): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const ta = a.at ?? -1;
  const tb = b.at ?? -1;
  if (ta !== tb) return ta - tb;
  // Same instant: any fixed order keeps the merge symmetric.
  const ka = entryKey(a);
  const kb = entryKey(b);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}

/** The review deck is the replay of the answers, as recorded day by day. */
export function rebuildDeck(entries: readonly ProgressEntry[]): ReviewDeck {
  let deck: ReviewDeck = {};
  for (const e of entries)
    if (DECK_SOURCES.has(e.source))
      deck = recordReview(deck, e.itemId, e.correct, e.date);
  return deck;
}

function lowerCard(
  a: ReviewDeck[string] | undefined,
  b: ReviewDeck[string] | undefined,
) {
  if (!a) return b;
  if (!b) return a;
  if (a.box !== b.box) return a.box < b.box ? a : b;
  return a.due <= b.due ? a : b;
}

export function mergeSnapshots(
  a: LearnerSnapshot,
  b: LearnerSnapshot,
): LearnerSnapshot {
  const unique = new Map<string, ProgressEntry>();
  for (const e of [...a.entries, ...b.entries]) unique.set(entryKey(e), e);
  const entries = [...unique.values()].sort(byTime).slice(-MAX_ENTRIES);

  // Rebuilt from the answers; a card whose answers were trimmed from the
  // history is kept, in the lower box of the two copies (more review).
  const deck = rebuildDeck(entries);
  const answered = new Set(
    entries.filter((e) => DECK_SOURCES.has(e.source)).map((e) => e.itemId),
  );
  for (const id of new Set([...Object.keys(a.deck), ...Object.keys(b.deck)])) {
    if (answered.has(id)) continue;
    const card = lowerCard(a.deck[id], b.deck[id]);
    if (card) deck[id] = card;
  }

  const exams = new Map<number, ExamResult>();
  for (const e of [...a.exams, ...b.exams]) exams.set(e.at, e);
  return {
    entries,
    deck,
    exams: [...exams.values()].sort((x, y) => x.at - y.at).slice(-MAX_EXAMS),
  };
}

/** Settings: the most recent change wins. */
export function mergePrefs(
  a: SyncedPrefs | null,
  b: SyncedPrefs | null,
): SyncedPrefs | null {
  if (!a) return b;
  if (!b) return a;
  return b.at > a.at ? b : a;
}
