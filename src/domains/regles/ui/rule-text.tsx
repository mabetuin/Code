import { splitRuleRefs } from "../domain/placeholders";
import type { RuleContext } from "./rule-context";

/** Renders a text whose rule references are replaced by the values in force. */
export function RuleText({ text, ctx }: { text: string; ctx: RuleContext }) {
  return (
    <>
      {splitRuleRefs(text).map((segment, i) => {
        if (segment.type === "text") return <span key={i}>{segment.text}</span>;
        const rule = ctx.rules.get(segment.key);
        return (
          <strong
            key={i}
            data-rule={segment.key}
            className="font-semibold whitespace-nowrap"
          >
            {rule ? ctx.format(rule.value, rule.unit) : ctx.words.unknown}
          </strong>
        );
      })}
    </>
  );
}
