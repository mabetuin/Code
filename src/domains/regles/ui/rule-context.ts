import type { Locale } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { getEnv } from "@/env";
import { PILOT_TIME_ZONE, isoDateIn } from "../domain/dates";
import {
  formatRuleValue,
  type RuleValue,
  type ValueWords,
} from "../domain/values";
import {
  loadRulesInForce,
  ruleModeFor,
  type RuleInForce,
} from "../infra/rules-repository";

export type RuleContext = {
  date: string;
  locale: Locale;
  rules: Map<string, RuleInForce>;
  words: ValueWords;
  format: (value: RuleValue | null, unit: string | null) => string;
};

/** Rules of a country in force today, with the words to display them. */
export async function ruleContext(
  countryCode: string | null,
  locale: Locale,
): Promise<RuleContext> {
  const t = await getTranslations({ locale, namespace: "rules" });
  const words = {
    none: t("none"),
    prohibited: t("prohibited"),
    unknown: t("unknown"),
  };
  const date = isoDateIn(PILOT_TIME_ZONE, new Date());
  const list = countryCode
    ? await loadRulesInForce(
        getDb(),
        countryCode,
        date,
        ruleModeFor(getEnv().APP_ENV),
      )
    : [];
  return {
    date,
    locale,
    rules: new Map(list.map((r) => [r.key, r])),
    words,
    format: (value, unit) => formatRuleValue(value, unit, locale, words),
  };
}

/** Text with every {{rule:key}} replaced by the value in force, as plain text. */
export function plainRuleText(text: string, ctx: RuleContext): string {
  return text.replace(/\{\{rule:([a-z0-9_.]+)\}\}/g, (_, key: string) => {
    const rule = ctx.rules.get(key);
    return rule ? ctx.format(rule.value, rule.unit) : ctx.words.unknown;
  });
}
