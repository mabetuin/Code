import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/design/components/json-ld";
import { BackLink, PageMain } from "@/design/components/page";
import { travelJsonLd } from "@/domains/contenus/domain/json-ld";
import { getDb } from "@/db/client";
import { getContent } from "@/domains/contenus/infra/contents-repository";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { ruleContext } from "@/domains/regles/ui/rule-context";
import { RuleList } from "@/domains/regles/ui/rule-list";
import { RuleText } from "@/domains/regles/ui/rule-text";
import { getEnv } from "@/env";
import { alternatesFor } from "@/i18n/alternates";
import { languageName } from "@/i18n/format";
import { routing } from "@/i18n/routing";
import { PageAd } from "@/domains/publicite/ui/page-ads";

type Props = PageProps<"/[locale]/[country]/travel">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "country" });
  return {
    title: `${t("travel")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/travel`),
  };
}

/** Travel sheet: readable without an account (cahier §3). */
export default async function TravelPage({ params }: Props) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("travel");
  const tl = await getTranslations("lesson");
  const name = countryName(country, locale);
  const sheet = await getContent(
    getDb(),
    { kind: "travel_sheet", countryCode: country, slug: "travel" },
    locale,
    getEnv().APP_ENV,
  );

  if (!sheet) {
    return (
      <PageMain>
        <BackLink href={`/${country}`}>{name}</BackLink>
        <p className="text-lg">{t("missing")}</p>
      </PageMain>
    );
  }

  const ctx = await ruleContext(country, locale);
  const rules = sheet.body.ruleKeys
    .map((key) => ctx.rules.get(key))
    .filter((r) => r !== undefined);

  return (
    <PageMain>
      <JsonLd
        data={travelJsonLd({
          url: new URL(`/${locale}/${country}/travel`, getEnv().APP_URL).href,
          title: sheet.body.title,
          locale: sheet.locale,
          country: name,
          authority: sheet.body.authority,
        })}
      />
      <BackLink href={`/${country}`}>{name}</BackLink>
      {sheet.locale !== locale && (
        <p className="mb-6 rounded-lg bg-surface px-4 py-3">
          {tl("fallback", { shown: languageName(sheet.locale, locale) })}
        </p>
      )}
      <div lang={sheet.locale}>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {sheet.body.title}
        </h1>
        <p className="mt-4 text-lg text-pretty">{sheet.body.intro}</p>
      </div>

      <section aria-labelledby="rules" className="mt-10">
        <h2 id="rules" className="mb-4 text-xl font-semibold">
          {t("rules")}
        </h2>
        <RuleList rules={rules} ctx={ctx} />
      </section>

      {sheet.body.tips.length > 0 && (
        <section aria-labelledby="tips" className="mt-10" lang={sheet.locale}>
          <h2 id="tips" className="text-xl font-semibold" lang={locale}>
            {t("tips")}
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-lg">
            {sheet.body.tips.map((tip) => (
              <li key={tip}>
                <RuleText text={tip} ctx={ctx} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="official" className="mt-10">
        <h2 id="official" className="text-xl font-semibold">
          {t("official")}
        </h2>
        <p className="mt-2">
          <a
            href={sheet.body.authority.url}
            rel="noopener noreferrer"
            lang={sheet.locale}
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            {sheet.body.authority.name}
          </a>
        </p>
      </section>

      {/* After the content only: the ad never pushes the text down (N14). */}
      <PageAd
        pageType="travel"
        slot={1}
        country={country}
        locale={locale}
        pagePath={`/${locale}/${country}/travel`}
      />
    </PageMain>
  );
}
