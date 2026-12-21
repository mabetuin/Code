import { getTranslations } from "next-intl/server";
import { formatDate, pickLabel, pickLocalized } from "@/i18n/format";
import type { RuleInForce } from "../infra/rules-repository";
import type { RuleContext } from "./rule-context";

/** Rules with their value in force, note, official source and scheduled change. */
export async function RuleList({
  rules,
  ctx,
}: {
  rules: RuleInForce[];
  ctx: RuleContext;
}) {
  const t = await getTranslations({ locale: ctx.locale, namespace: "rules" });
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rules.map((rule) => {
        const note = pickLocalized(rule.note, ctx.locale);
        return (
          <li key={rule.key} className="py-4" data-rule-key={rule.key}>
            <p className="text-sm text-muted">
              {pickLabel(rule.label, ctx.locale)}
            </p>
            <p className="mt-1 text-xl font-semibold">
              {ctx.format(rule.value, rule.unit)}
            </p>
            {note && (
              <p lang={note.lang} className="mt-1 text-pretty">
                {note.text}
              </p>
            )}
            {rule.upcoming && (
              <p className="mt-2 rounded-lg bg-surface px-3 py-2 font-medium">
                {t("upcoming", {
                  date: formatDate(rule.upcoming.validFrom, ctx.locale),
                  value: ctx.format(rule.upcoming.value, rule.unit),
                })}
              </p>
            )}
            <div className="mt-2 text-sm text-muted">
              <p>
                {t("source")}{" "}
                <a
                  href={rule.sourceUrl}
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {rule.sourceRef}
                </a>
              </p>
              <p>
                {t("consulted", {
                  date: formatDate(rule.sourceConsultedAt, ctx.locale),
                })}
                {rule.validFrom &&
                  ` · ${t("inForceSince", { date: formatDate(rule.validFrom, ctx.locale) })}`}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
