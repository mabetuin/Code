import { describe, expect, it } from "vitest";
import { addMonths, purgeDecision, type PurgeSubject } from "./purge";

const now = new Date("2028-07-01T03:00:00Z");
const day = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(now.getTime() - ms);

function subject(over: Partial<PurgeSubject>): PurgeSubject {
  return {
    createdAt: ago(1000 * day),
    lastActiveAt: ago(10 * day),
    purgeNoticeAt: null,
    hasEmail: true,
    parentalConsent: "not_required",
    ...over,
  };
}

describe("addMonths", () => {
  it("keeps the day of month, or the last day of a shorter month", () => {
    expect(addMonths(new Date("2026-01-15T00:00:00Z"), 24).toISOString()).toBe(
      "2028-01-15T00:00:00.000Z",
    );
    expect(addMonths(new Date("2026-08-31T00:00:00Z"), 18).toISOString()).toBe(
      "2028-02-29T00:00:00.000Z",
    );
  });
});

describe("purgeDecision", () => {
  it("leaves an active account alone", () => {
    expect(purgeDecision(subject({}), now)).toEqual({ action: "none" });
  });

  it("sends the notice 30 days before 24 months of inactivity", () => {
    const deadline = now; // inactive for exactly 24 months on `now`
    const lastActiveAt = addMonths(deadline, -24);
    const before = new Date(now.getTime() - 30 * day - 1);
    expect(purgeDecision(subject({ lastActiveAt }), before)).toEqual({
      action: "none",
    });
    const onTime = new Date(now.getTime() - 30 * day);
    expect(purgeDecision(subject({ lastActiveAt }), onTime)).toEqual({
      action: "notify",
      deleteAfter: deadline,
    });
  });

  it("deletes 30 days after the notice, not before", () => {
    const purgeNoticeAt = ago(30 * day);
    const lastActiveAt = addMonths(now, -24);
    expect(
      purgeDecision(subject({ lastActiveAt, purgeNoticeAt }), now),
    ).toEqual({ action: "delete", reason: "inactive" });
    expect(
      purgeDecision(
        subject({ lastActiveAt, purgeNoticeAt }),
        new Date(now.getTime() - 1),
      ),
    ).toEqual({ action: "wait" });
  });

  it("always gives the full 30 days, even when the notice is late", () => {
    const lastActiveAt = addMonths(now, -25);
    expect(purgeDecision(subject({ lastActiveAt }), now)).toEqual({
      action: "notify",
      deleteAfter: new Date(now.getTime() + 30 * day),
    });
  });

  it("cancels the notice when the learner came back", () => {
    const purgeNoticeAt = ago(20 * day);
    const lastActiveAt = ago(2 * day);
    expect(
      purgeDecision(subject({ lastActiveAt, purgeNoticeAt }), now),
    ).toEqual({ action: "clear_notice" });
  });

  it("deletes an account without e-mail after 24 months: no notice can reach it", () => {
    const lastActiveAt = addMonths(now, -24);
    expect(
      purgeDecision(subject({ lastActiveAt, hasEmail: false }), now),
    ).toEqual({ action: "delete", reason: "inactive" });
    expect(
      purgeDecision(
        subject({ lastActiveAt: ago(700 * day), hasEmail: false }),
        now,
      ),
    ).toEqual({ action: "none" });
  });

  it("deletes an account still waiting for parental consent after 30 days", () => {
    expect(
      purgeDecision(
        subject({ parentalConsent: "pending", createdAt: ago(30 * day) }),
        now,
      ),
    ).toEqual({ action: "delete", reason: "consent_missing" });
    expect(
      purgeDecision(
        subject({ parentalConsent: "pending", createdAt: ago(29 * day) }),
        now,
      ),
    ).toEqual({ action: "none" });
  });
});
