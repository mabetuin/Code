import { describe, expect, it } from "vitest";
import type { Grant } from "./roles";
import {
  checkContentAction,
  checkRuleAction,
  contentActionsFor,
  planPublish,
  planRetire,
  type ContentContext,
} from "./workflow";

const g = (
  role: Grant["role"],
  country: string | null,
  locale: string | null,
): Grant => ({ role, country, locale });

const AUTHOR = "u-author";
const EXPERT = "u-expert";
const TRANSLATOR = "u-translator";
const REVIEWER = "u-reviewer";

const grantsOf: Record<string, Grant[]> = {
  [AUTHOR]: [g("author", "fr", null)],
  [EXPERT]: [g("expert", "fr", null)],
  [TRANSLATOR]: [g("translator", null, "de")],
  [REVIEWER]: [g("reviewer", null, "de")],
};

function source(over: Partial<ContentContext> = {}): ContentContext {
  return {
    status: "draft",
    isSource: true,
    scope: "fr",
    locale: "fr",
    creatorId: AUTHOR,
    stale: false,
    sourcePublished: false,
    ...over,
  };
}

function translation(over: Partial<ContentContext> = {}): ContentContext {
  return source({
    isSource: false,
    locale: "de",
    creatorId: TRANSLATOR,
    sourcePublished: true,
    ...over,
  });
}

const run = (
  actor: string,
  action: Parameters<typeof checkContentAction>[0]["action"],
  ctx: ContentContext,
) =>
  checkContentAction({
    action,
    actorId: actor,
    grants: grantsOf[actor] ?? [],
    ...ctx,
  });

describe("source text: draft → in review → validated → published (F22)", () => {
  it("follows the full circuit with the right roles", () => {
    expect(run(AUTHOR, "submit", source())).toEqual({
      ok: true,
      to: "in_review",
    });
    expect(run(EXPERT, "approve", source({ status: "in_review" }))).toEqual({
      ok: true,
      to: "validated",
    });
    expect(run(EXPERT, "publish", source({ status: "validated" }))).toEqual({
      ok: true,
      to: "published",
    });
    expect(run(EXPERT, "archive", source({ status: "published" }))).toEqual({
      ok: true,
      to: "archived",
    });
  });

  it("refuses validation by an author, a translator or another country's expert", () => {
    const inReview = source({ status: "in_review" });
    expect(run(AUTHOR, "approve", inReview)).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(run(TRANSLATOR, "approve", inReview)).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(
      checkContentAction({
        action: "approve",
        actorId: "u-de",
        grants: [g("expert", "de", null)],
        ...inReview,
      }),
    ).toEqual({ ok: false, reason: "forbidden" });
  });

  it("never lets anyone validate their own text", () => {
    expect(
      run(
        EXPERT,
        "approve",
        source({ status: "in_review", creatorId: EXPERT }),
      ),
    ).toEqual({ ok: false, reason: "own_work" });
  });

  it("refuses an action that does not follow from the status", () => {
    expect(run(EXPERT, "publish", source({ status: "in_review" }))).toEqual({
      ok: false,
      reason: "invalid_transition",
    });
    expect(run(AUTHOR, "submit", source({ status: "published" }))).toEqual({
      ok: false,
      reason: "invalid_transition",
    });
  });

  it("lets the expert send a text back to its author", () => {
    expect(run(EXPERT, "reject", source({ status: "in_review" }))).toEqual({
      ok: true,
      to: "draft",
    });
    expect(run(EXPERT, "reject", source({ status: "validated" }))).toEqual({
      ok: true,
      to: "draft",
    });
  });
});

describe("translation: translator, native reviewer, then the country's expert", () => {
  it("follows the full circuit", () => {
    expect(run(TRANSLATOR, "submit", translation())).toEqual({
      ok: true,
      to: "in_review",
    });
    expect(
      run(REVIEWER, "approve", translation({ status: "in_review" })),
    ).toEqual({
      ok: true,
      to: "reviewed",
    });
    expect(run(EXPERT, "approve", translation({ status: "reviewed" }))).toEqual(
      {
        ok: true,
        to: "validated",
      },
    );
    expect(
      run(EXPERT, "publish", translation({ status: "validated" })),
    ).toEqual({
      ok: true,
      to: "published",
    });
  });

  it("is validated only by the country's expert, after the native review (rule 2)", () => {
    expect(
      run(EXPERT, "approve", translation({ status: "in_review" })),
    ).toEqual({ ok: false, reason: "forbidden" });
    expect(
      run(REVIEWER, "approve", translation({ status: "reviewed" })),
    ).toEqual({ ok: false, reason: "forbidden" });
    expect(run(EXPERT, "publish", translation({ status: "reviewed" }))).toEqual(
      { ok: false, reason: "invalid_transition" },
    );
    expect(run(EXPERT, "reject", translation({ status: "reviewed" }))).toEqual({
      ok: true,
      to: "draft",
    });
    expect(
      run(EXPERT, "approve", translation({ status: "reviewed", stale: true })),
    ).toEqual({ ok: false, reason: "stale" });
  });

  it("refuses a reviewer of another language and the translator themself", () => {
    expect(
      checkContentAction({
        action: "approve",
        actorId: "u-it",
        grants: [g("reviewer", null, "it")],
        ...translation({ status: "in_review" }),
      }),
    ).toEqual({ ok: false, reason: "forbidden" });
    expect(
      checkContentAction({
        action: "approve",
        actorId: TRANSLATOR,
        grants: [g("translator", null, "de"), g("reviewer", null, "de")],
        ...translation({ status: "in_review" }),
      }),
    ).toEqual({ ok: false, reason: "own_work" });
  });

  it("blocks a stale translation until it is redone (F23)", () => {
    expect(run(TRANSLATOR, "submit", translation({ stale: true }))).toEqual({
      ok: false,
      reason: "stale",
    });
    expect(
      run(
        REVIEWER,
        "approve",
        translation({ status: "in_review", stale: true }),
      ),
    ).toEqual({ ok: false, reason: "stale" });
    expect(
      run(EXPERT, "publish", translation({ status: "validated", stale: true })),
    ).toEqual({ ok: false, reason: "stale" });
  });

  it("publishes a translation only after its source", () => {
    expect(
      run(
        EXPERT,
        "publish",
        translation({ status: "validated", sourcePublished: false }),
      ),
    ).toEqual({ ok: false, reason: "source_not_published" });
  });

  it("sends a translation marked 'to review' back through the reviewer", () => {
    expect(
      run(TRANSLATOR, "submit", translation({ status: "to_review" })),
    ).toEqual({
      ok: true,
      to: "in_review",
    });
  });
});

describe("actions offered on screen", () => {
  it("lists only what the actor may do now", () => {
    expect(
      contentActionsFor({
        actorId: EXPERT,
        grants: grantsOf[EXPERT] ?? [],
        ...source({ status: "in_review" }),
      }),
    ).toEqual(["approve", "reject"]);
    expect(
      contentActionsFor({
        actorId: AUTHOR,
        grants: grantsOf[AUTHOR] ?? [],
        ...source({ status: "in_review" }),
      }),
    ).toEqual([]);
  });
});

describe("publishing", () => {
  it("archives the language's previously published versions", () => {
    const versions = [
      { id: "a", locale: "fr", number: 1, status: "published" as const },
      { id: "b", locale: "fr", number: 2, status: "validated" as const },
      { id: "c", locale: "de", number: 1, status: "published" as const },
    ];
    expect(planPublish(versions, "b")).toEqual({ archive: ["a"] });
  });
});

describe("rule versions (F20, F21)", () => {
  const ctx = { country: "fr", creatorId: AUTHOR, hasValue: true };

  it("lets authors and experts schedule, and only another expert validate", () => {
    expect(
      checkRuleAction({
        action: "schedule",
        actorId: AUTHOR,
        grants: grantsOf[AUTHOR] ?? [],
        status: null,
        ...ctx,
      }),
    ).toEqual({ ok: true, to: "draft" });
    expect(
      checkRuleAction({
        action: "validate",
        actorId: AUTHOR,
        grants: grantsOf[AUTHOR] ?? [],
        status: "draft",
        ...ctx,
      }),
    ).toEqual({ ok: false, reason: "forbidden" });
    expect(
      checkRuleAction({
        action: "validate",
        actorId: EXPERT,
        grants: grantsOf[EXPERT] ?? [],
        status: "draft",
        ...ctx,
      }),
    ).toEqual({ ok: true, to: "validated" });
    expect(
      checkRuleAction({
        action: "validate",
        actorId: EXPERT,
        grants: grantsOf[EXPERT] ?? [],
        status: "draft",
        ...ctx,
        creatorId: EXPERT,
      }),
    ).toEqual({ ok: false, reason: "own_work" });
  });

  it("never validates a rule without a value (non-negotiable rule 1)", () => {
    expect(
      checkRuleAction({
        action: "validate",
        actorId: EXPERT,
        grants: grantsOf[EXPERT] ?? [],
        status: "draft",
        ...ctx,
        hasValue: false,
      }),
    ).toEqual({ ok: false, reason: "no_value" });
  });

  it("retires a version and reopens the one it had closed", () => {
    expect(
      checkRuleAction({
        action: "retire",
        actorId: EXPERT,
        grants: grantsOf[EXPERT] ?? [],
        status: "draft",
        ...ctx,
      }),
    ).toEqual({ ok: true, to: "retired" });
    expect(
      checkRuleAction({
        action: "retire",
        actorId: EXPERT,
        grants: grantsOf[EXPERT] ?? [],
        status: "retired",
        ...ctx,
      }),
    ).toEqual({ ok: false, reason: "invalid_transition" });
    const versions = [
      {
        id: "old",
        validFrom: "2020-01-01",
        validTo: "2030-01-01",
        status: "validated" as const,
      },
      {
        id: "new",
        validFrom: "2030-01-01",
        validTo: null,
        status: "draft" as const,
      },
    ];
    expect(planRetire(versions, "new")).toEqual({
      reopen: { id: "old", validTo: null },
    });
    expect(planRetire(versions, "old")).toEqual({ reopen: null });
  });
});
