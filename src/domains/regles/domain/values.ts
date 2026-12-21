import { z } from "zod";

/**
 * A rule value. `none`: the law sets no general limit (e.g. German motorways).
 * `prohibited`: total ban (e.g. alcohol for novice drivers in Germany or Italy).
 * A null value means "not sourced yet": it is shown as "to be confirmed".
 */
export const ruleValueSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("number"), value: z.number().finite() }),
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("prohibited") }),
]);

export type RuleValue = z.infer<typeof ruleValueSchema>;

export function parseRuleValue(input: unknown): RuleValue | null {
  if (input === null) return null;
  return ruleValueSchema.parse(input);
}

export type ValueWords = { none: string; prohibited: string; unknown: string };

/** "0,5 g/L" in French, "0.5 g/L" in English. The unit symbol is not translated. */
export function formatRuleValue(
  value: RuleValue | null,
  unit: string | null,
  locale: string,
  words: ValueWords,
): string {
  if (value === null) return words.unknown;
  if (value.kind === "none") return words.none;
  if (value.kind === "prohibited") return words.prohibited;
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 3,
  }).format(value.value);
  return unit ? `${number}\u00a0${unit}` : number;
}

/** Units that measure exactly the same thing (1 mg/ml = 1 g/L). */
const EQUIVALENT_UNITS: Record<string, string> = { "mg/ml": "g/L" };

function canonicalUnit(unit: string | null): string | null {
  return unit === null ? null : (EQUIVALENT_UNITS[unit] ?? unit);
}

/** true/false when comparable, null when the comparison would be misleading. */
export function sameValue(
  a: RuleValue | null,
  unitA: string | null,
  b: RuleValue | null,
  unitB: string | null,
): boolean | null {
  if (a === null || b === null) return null;
  if (a.kind !== b.kind) return false;
  if (a.kind !== "number" || b.kind !== "number") return true;
  if (canonicalUnit(unitA) !== canonicalUnit(unitB)) return null;
  return a.value === b.value;
}
