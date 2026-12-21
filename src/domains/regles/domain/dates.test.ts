import { describe, expect, it } from "vitest";
import { addDays, isoDateIn } from "./dates";

describe("isoDateIn", () => {
  it("gives the local calendar date, not the UTC one", () => {
    const lateEvening = new Date("2026-12-31T23:30:00Z");
    expect(isoDateIn("UTC", lateEvening)).toBe("2026-12-31");
    expect(isoDateIn("Europe/Paris", lateEvening)).toBe("2027-01-01");
  });
});

describe("addDays", () => {
  it("crosses months and years", () => {
    expect(addDays("2026-12-22", 10)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
});
