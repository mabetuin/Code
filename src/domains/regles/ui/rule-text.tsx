import { splitRuleRefs } from "../domain/placeholders";
import type { RuleContext } from "./rule-context";

/**
 * A short value ("130 km/h", "0,5 g/l") stays on one line; a value written in
 * words ("keine allgemeine Höchstgeschwindigkeit") wraps, so that nothing
 * scrolls sideways on a 320 px screen (N10).
 */
const KEEP_TOGETHER = 16;

/** Renders a text whose rule references are replaced by the values in force. */
export function RuleText({ text, ctx }: { text: string; ctx: RuleContext }) {
  return (
    <>
      {splitRuleRefs(text).map((segment, i) => {
        if (segment.type === "text") return <span key={i}>{segment.text}</span>;
        const rule = ctx.rules.get(segment.key);
        const value = rule
          ? ctx.format(rule.value, rule.unit)
          : ctx.words.unknown;
        return (
          <strong
            key={i}
            data-rule={segment.key}
            className={
              value.length <= KEEP_TOGETHER
                ? "font-semibold whitespace-nowrap"
                : "font-semibold"
            }
          >
            {value}
          </strong>
        );
      })}
    </>
  );
}
