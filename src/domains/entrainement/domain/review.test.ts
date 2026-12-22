import { describe, expect, it } from "vitest";
import { dueCards, recordReview, type ReviewDeck } from "./review";

const today = "2026-12-22";

describe("spaced review of mistakes (F06)", () => {
  it("adds a missed question, due at once", () => {
    const deck = recordReview({}, "q1", false, today);
    expect(deck.q1).toEqual({ box: 1, due: today });
  });

  it("ignores a right answer to a question never missed", () => {
    expect(recordReview({}, "q1", true, today)).toEqual({});
  });

  it("spaces reviews further after each right answer: 1, 3, 7, 14 days", () => {
    let deck: ReviewDeck = recordReview({}, "q1", false, today);
    deck = recordReview(deck, "q1", true, today);
    expect(deck.q1).toEqual({ box: 2, due: "2026-12-23" });
    deck = recordReview(deck, "q1", true, "2026-12-23");
    expect(deck.q1).toEqual({ box: 3, due: "2026-12-26" });
    deck = recordReview(deck, "q1", true, "2026-12-26");
    expect(deck.q1).toEqual({ box: 4, due: "2027-01-02" });
    deck = recordReview(deck, "q1", true, "2027-01-02");
    expect(deck.q1).toEqual({ box: 5, due: "2027-01-16" });
  });

  it("retires a question once answered right in the last box", () => {
    const deck = recordReview(
      { q1: { box: 5, due: today } },
      "q1",
      true,
      today,
    );
    expect(deck).toEqual({});
  });

  it("sends a question back to the first box after a new mistake", () => {
    const deck = recordReview(
      { q1: { box: 4, due: today } },
      "q1",
      false,
      today,
    );
    expect(deck.q1).toEqual({ box: 1, due: today });
  });

  it("lists due questions, most overdue first", () => {
    const deck: ReviewDeck = {
      a: { box: 2, due: "2026-12-30" },
      b: { box: 1, due: "2026-12-20" },
      c: { box: 3, due: today },
    };
    expect(dueCards(deck, today)).toEqual(["b", "c"]);
  });
});
