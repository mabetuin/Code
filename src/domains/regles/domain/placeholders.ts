/**
 * Contents refer to a rule by its key, never by its value (non-negotiable
 * rule 5): `{{rule:speed.urban.default}}` is replaced at display time by the
 * value in force for the content's country.
 */
const RULE_REF = /\{\{rule:([a-z0-9_.]+)\}\}/g;

export type Segment =
  { type: "text"; text: string } | { type: "rule"; key: string };

export function extractRuleKeys(texts: readonly string[]): string[] {
  const keys = new Set<string>();
  for (const text of texts) {
    for (const match of text.matchAll(RULE_REF)) keys.add(match[1] as string);
  }
  return [...keys];
}

export function splitRuleRefs(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(RULE_REF)) {
    const start = match.index;
    if (start > last)
      segments.push({ type: "text", text: text.slice(last, start) });
    segments.push({ type: "rule", key: match[1] as string });
    last = start + match[0].length;
  }
  if (last < text.length)
    segments.push({ type: "text", text: text.slice(last) });
  return segments;
}
