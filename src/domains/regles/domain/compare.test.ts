import { describe, expect, it } from "vitest";
import { compareCountries, type RuleSnapshot } from "./compare";

const snap = (
  key: string,
  value: RuleSnapshot["value"],
  unit: string | null = "km/h",
): RuleSnapshot => ({ key, value, unit });

describe("compareCountries (F07)", () => {
  const fr = [
    snap("speed.urban.default", { kind: "number", value: 50 }),
    snap("speed.motorway.default", { kind: "number", value: 130 }),
    snap("alcohol.blood.general", { kind: "number", value: 0.5 }, "g/L"),
    snap("speed.motorway.wet", { kind: "number", value: 110 }),
  ];
  const de = [
    snap("speed.urban.default", { kind: "number", value: 50 }),
    snap("speed.motorway.default", { kind: "none" }),
    snap("alcohol.blood.general", { kind: "number", value: 0.5 }, "‰"),
    snap("speed.motorway.recommended", { kind: "number", value: 130 }),
  ];

  it("keeps only what differs, and says how", () => {
    const rows = compareCountries(fr, de);
    expect(rows.map((r) => [r.key, r.status])).toEqual([
      ["speed.motorway.default", "different"],
      ["alcohol.blood.general", "not_comparable"],
      ["speed.motorway.wet", "only_a"],
      ["speed.motorway.recommended", "only_b"],
    ]);
  });

  it("can also return identical rules", () => {
    const rows = compareCountries(fr, de, { includeSame: true });
    expect(rows.find((r) => r.key === "speed.urban.default")?.status).toBe(
      "same",
    );
  });

  it("flags rules whose value is still unknown", () => {
    const rows = compareCountries(
      [snap("speed.urban.default", null)],
      [snap("speed.urban.default", { kind: "number", value: 50 })],
    );
    expect(rows[0]?.status).toBe("unknown");
  });
});
