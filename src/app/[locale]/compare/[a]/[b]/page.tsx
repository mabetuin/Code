import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import {
  compareCountries,
  type ComparisonRow,
} from "@/domains/regles/domain/compare";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { CompareForm } from "@/domains/regles/ui/compare-form";
import {
  ruleContext,
  type RuleContext,
} from "@/domains/regles/ui/rule-context";
import { alternatesFor } from "@/i18n/alternates";
import { pickLabel } from "@/i18n/format";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/compare/[a]/[b]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, a, b } = await params;
  if (
    !hasLocale(routing.locales, locale) ||
    !isCountryCode(a) ||
    !isCountryCode(b)
  )
    return {};
  const t = await getTranslations({ locale, namespace: "compare" });
  return {
    title: t("heading", {
      a: countryName(a, locale),
      b: countryName(b, locale),
    }),
    alternates: alternatesFor(locale, `/compare/${a}/${b}`),
  };
}

function Value({
  side,
  ctx,
  missing,
}: {
  side: ComparisonRow["a"];
  ctx: RuleContext;
  missing: string;
}) {
  if (!side) return <span className="text-muted">{missing}</span>;
  return (
    <span className="font-semibold">{ctx.format(side.value, side.unit)}</span>
  );
}

/** F07: only the differences between two countries' rules in force today. */
export default async function CompareResultPage({ params }: Props) {
  const { locale, a, b } = await params;
  if (
    !hasLocale(routing.locales, locale) ||
    !isCountryCode(a) ||
    !isCountryCode(b) ||
    a === b
  )
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("compare");
  const [ctxA, ctxB] = await Promise.all([
    ruleContext(a, locale),
    ruleContext(b, locale),
  ]);
  const snapshot = (ctx: RuleContext) =>
    [...ctx.rules.values()].map((r) => ({
      key: r.key,
      value: r.value,
      unit: r.unit,
    }));
  const all = compareCountries(snapshot(ctxA), snapshot(ctxB), {
    includeSame: true,
  });
  const rows = all.filter((r) => r.status !== "same");
  const hidden = all.length - rows.length;
  const nameA = countryName(a, locale);
  const nameB = countryName(b, locale);
  const label = (key: string) =>
    pickLabel(
      ctxA.rules.get(key)?.label ?? ctxB.rules.get(key)?.label ?? null,
      locale,
    ) ?? key;
  const statusNote: Partial<Record<ComparisonRow["status"], string>> = {
    not_comparable: t("notComparable"),
    unknown: t("unknown"),
  };

  return (
    <PageMain>
      <BackLink href="/compare">{t("title")}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("heading", { a: nameA, b: nameB })}
      </h1>
      <p className="mt-3 text-lg text-muted">{t("lead")}</p>

      {rows.length === 0 ? (
        <p className="mt-8 text-lg">{t("noDifference")}</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {rows.map((row) => (
            <li key={row.key} className="py-4" data-status={row.status}>
              <h2 className="font-medium">{label(row.key)}</h2>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="text-muted">{nameA}</dt>
                <dd>
                  <Value side={row.a} ctx={ctxA} missing={t("noEquivalent")} />
                </dd>
                <dt className="text-muted">{nameB}</dt>
                <dd>
                  <Value side={row.b} ctx={ctxB} missing={t("noEquivalent")} />
                </dd>
              </dl>
              {statusNote[row.status] && (
                <p className="mt-2 text-sm text-muted">
                  {statusNote[row.status]}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <p className="mt-4 text-muted">{t("hiddenSame", { count: hidden })}</p>
      )}

      <section className="mt-12" aria-label={t("title")}>
        <CompareForm locale={locale} a={a} b={b} />
      </section>
    </PageMain>
  );
}
