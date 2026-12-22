import { describe, expect, it } from "vitest";
import type { ProgressEntry } from "@/domains/simulation/domain/progress";
import {
  MAX_EXAMS,
  emptySnapshot,
  learnerSnapshotSchema,
  mergePrefs,
  mergeSnapshots,
  rebuildDeck,
  type LearnerSnapshot,
} from "./sync";

const entry = (
  itemId: string,
  correct: boolean,
  date: string,
  at: number,
  source: ProgressEntry["source"] = "practice",
): ProgressEntry => ({ itemId, theme: "traffic", correct, date, source, at });

function snapshot(over: Partial<LearnerSnapshot>): LearnerSnapshot {
  return { ...emptySnapshot(), ...over };
}

describe("mergeSnapshots", () => {
  it("keeps the answers of both devices once, in time order", () => {
    const a = snapshot({
      entries: [
        entry("q1", false, "2026-12-20", 1),
        entry("q2", true, "2026-12-21", 3),
      ],
    });
    const b = snapshot({
      entries: [
        entry("q1", false, "2026-12-20", 1),
        entry("q3", true, "2026-12-20", 2),
      ],
    });
    const merged = mergeSnapshots(a, b);
    expect(merged.entries.map((e) => e.itemId)).toEqual(["q1", "q3", "q2"]);
    expect(mergeSnapshots(merged, a)).toEqual(merged);
  });

  it("is the same whichever side comes first", () => {
    const a = snapshot({ entries: [entry("q1", true, "2026-12-20", 5)] });
    const b = snapshot({ entries: [entry("q2", false, "2026-12-20", 4)] });
    expect(mergeSnapshots(a, b)).toEqual(mergeSnapshots(b, a));
  });

  it("rebuilds the review deck from the merged answers", () => {
    // Device A missed q1, device B later answered it right: box 2.
    const a = snapshot({
      entries: [entry("q1", false, "2026-12-20", 1)],
      deck: { q1: { box: 1, due: "2026-12-20" } },
    });
    const b = snapshot({
      entries: [entry("q1", true, "2026-12-21", 2)],
      deck: {},
    });
    expect(mergeSnapshots(a, b).deck).toEqual({
      q1: { box: 2, due: "2026-12-22" },
    });
  });

  it("ignores scene answers in the deck, and keeps cards whose history was trimmed", () => {
    const a = snapshot({
      entries: [entry("scene-1", false, "2026-12-20", 1, "scene")],
      deck: { old: { box: 3, due: "2026-12-30" } },
    });
    const b = snapshot({ deck: { old: { box: 2, due: "2026-12-24" } } });
    expect(mergeSnapshots(a, b).deck).toEqual({
      old: { box: 2, due: "2026-12-24" },
    });
  });

  it("keeps the last mock exams of both devices", () => {
    const exams = Array.from({ length: MAX_EXAMS + 5 }, (_, i) => ({
      at: i,
      date: "2026-12-20",
      passed: i % 2 === 0,
    }));
    const merged = mergeSnapshots(
      snapshot({ exams: exams.slice(0, 30) }),
      snapshot({ exams: exams.slice(20) }),
    );
    expect(merged.exams).toHaveLength(MAX_EXAMS);
    expect(merged.exams.at(-1)?.at).toBe(MAX_EXAMS + 4);
  });

  it("accepts answers recorded before timestamps existed", () => {
    const parsed = learnerSnapshotSchema.parse({
      entries: [
        {
          itemId: "q1",
          theme: "road",
          correct: true,
          date: "2026-12-01",
          source: "review",
        },
      ],
      deck: {},
      exams: [],
    });
    expect(parsed.entries[0]?.at).toBeUndefined();
    expect(mergeSnapshots(parsed, parsed).entries).toHaveLength(1);
  });
});

describe("rebuildDeck", () => {
  it("replays answers like the review deck does", () => {
    expect(
      rebuildDeck([
        entry("q1", false, "2026-12-20", 1),
        entry("q1", true, "2026-12-20", 2),
        entry("q2", true, "2026-12-20", 3),
      ]),
    ).toEqual({ q1: { box: 2, due: "2026-12-21" } });
  });
});

describe("mergePrefs", () => {
  it("keeps the most recent settings", () => {
    const older = { game: true, sounds: true, animations: true, at: 1 };
    const newer = { game: false, sounds: true, animations: false, at: 2 };
    expect(mergePrefs(older, newer)).toEqual(newer);
    expect(mergePrefs(newer, older)).toEqual(newer);
    expect(mergePrefs(null, older)).toEqual(older);
  });
});
