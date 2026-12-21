import { describe, expect, it } from "vitest";
import {
  RuleScheduleError,
  applicableVersion,
  planNewVersion,
  upcomingVersion,
  type DatedVersion,
} from "./versions";

const v = (
  id: string,
  validFrom: string | null,
  validTo: string | null,
  status: DatedVersion["status"] = "validated",
): DatedVersion => ({ id, validFrom, validTo, status });

describe("applicableVersion", () => {
  const history = [
    v("old", null, "2026-01-01"),
    v("current", "2026-01-01", "2027-03-01"),
    v("future", "2027-03-01", null),
  ];

  it("picks the version in force on the given date", () => {
    expect(applicableVersion(history, "2025-06-30", "production")?.id).toBe(
      "old",
    );
    expect(applicableVersion(history, "2026-07-14", "production")?.id).toBe(
      "current",
    );
  });

  it("switches by itself on the start date, end date excluded", () => {
    expect(applicableVersion(history, "2027-02-28", "production")?.id).toBe(
      "current",
    );
    expect(applicableVersion(history, "2027-03-01", "production")?.id).toBe(
      "future",
    );
  });

  it("treats an unknown start date as already in force", () => {
    expect(
      applicableVersion([v("a", null, null)], "1990-01-01", "production")?.id,
    ).toBe("a");
  });

  it("ignores drafts in production but shows them in preview", () => {
    const drafts = [v("d", null, null, "draft")];
    expect(applicableVersion(drafts, "2026-12-22", "production")).toBeNull();
    expect(applicableVersion(drafts, "2026-12-22", "preview")?.id).toBe("d");
  });

  it("never uses a retired version", () => {
    const retired = [v("r", null, null, "retired")];
    expect(applicableVersion(retired, "2026-12-22", "preview")).toBeNull();
  });

  it("prefers the latest start date when versions overlap", () => {
    const overlap = [v("a", null, null), v("b", "2026-06-01", null)];
    expect(applicableVersion(overlap, "2026-12-22", "production")?.id).toBe(
      "b",
    );
  });
});

describe("upcomingVersion", () => {
  it("returns the next scheduled version after the date", () => {
    const history = [
      v("now", null, "2027-03-01"),
      v("next", "2027-03-01", null),
    ];
    expect(upcomingVersion(history, "2026-12-22", "production")?.id).toBe(
      "next",
    );
    expect(upcomingVersion(history, "2027-03-01", "production")).toBeNull();
  });
});

describe("planNewVersion", () => {
  it("closes the open-ended version at the new start date", () => {
    const plan = planNewVersion([v("cur", null, null)], "2027-03-01");
    expect(plan.close).toEqual({ id: "cur", validTo: "2027-03-01" });
  });

  it("needs nothing to close when the current version already ends", () => {
    const plan = planNewVersion([v("cur", null, "2027-03-01")], "2027-03-01");
    expect(plan.close).toBeNull();
  });

  it("refuses a change that would overlap a later scheduled version", () => {
    const history = [
      v("cur", null, "2027-03-01"),
      v("next", "2027-03-01", null),
    ];
    expect(() => planNewVersion(history, "2027-01-01")).toThrow(
      RuleScheduleError,
    );
  });

  it("refuses a start date that is not a calendar date", () => {
    expect(() => planNewVersion([], "01/03/2027")).toThrow(RuleScheduleError);
  });
});
