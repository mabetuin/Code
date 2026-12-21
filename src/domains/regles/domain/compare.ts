import { sameValue, type RuleValue } from "./values";

export type RuleSnapshot = {
  key: string;
  value: RuleValue | null;
  unit: string | null;
};

export type ComparisonStatus =
  "same" | "different" | "not_comparable" | "unknown" | "only_a" | "only_b";

export type ComparisonRow = {
  key: string;
  a: RuleSnapshot | null;
  b: RuleSnapshot | null;
  status: ComparisonStatus;
};

/**
 * Compares the rules in force in two countries (F07). Rows follow the order of
 * country A, then the rules only country B has. Identical rules are left out
 * unless asked for: the page shows only what changes.
 */
export function compareCountries(
  a: readonly RuleSnapshot[],
  b: readonly RuleSnapshot[],
  options: { includeSame?: boolean } = {},
): ComparisonRow[] {
  const byKeyB = new Map(b.map((s) => [s.key, s]));
  const keysA = new Set(a.map((s) => s.key));
  const rows: ComparisonRow[] = [];

  for (const ruleA of a) {
    const ruleB = byKeyB.get(ruleA.key) ?? null;
    if (!ruleB) {
      rows.push({ key: ruleA.key, a: ruleA, b: null, status: "only_a" });
      continue;
    }
    const same = sameValue(ruleA.value, ruleA.unit, ruleB.value, ruleB.unit);
    let status: ComparisonStatus;
    if (ruleA.value === null || ruleB.value === null) status = "unknown";
    else if (same === null) status = "not_comparable";
    else status = same ? "same" : "different";
    rows.push({ key: ruleA.key, a: ruleA, b: ruleB, status });
  }
  for (const ruleB of b) {
    if (!keysA.has(ruleB.key)) {
      rows.push({ key: ruleB.key, a: null, b: ruleB, status: "only_b" });
    }
  }
  return options.includeSame ? rows : rows.filter((r) => r.status !== "same");
}
