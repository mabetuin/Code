import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageMain, primaryButton } from "@/design/components/page";
import {
  countryEndonym,
  countryName,
  isCountryCode,
} from "@/domains/regles/domain/countries";
import { alternatesFor } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/[country]">): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  return {
    title: countryName(country, locale),
    alternates: alternatesFor(locale, `/${country}`),
  };
}

export default async function CountryPage({
  params,
}: PageProps<"/[locale]/[country]">) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("country");
  const name = countryName(country, locale);
  const endonym = countryEndonym(country);

  const more = [
    {
      href: `/${country}/practice`,
      label: t("practice"),
      hint: t("practiceHint"),
    },
    { href: `/${country}/scenes`, label: t("scenes"), hint: t("scenesHint") },
    { href: `/${country}/exam`, label: t("exam"), hint: t("examHint") },
    {
      href: `/${country}/placement`,
      label: t("placement"),
      hint: t("placementHint"),
    },
    { href: `/${country}/review`, label: t("review"), hint: t("reviewHint") },
    {
      href: `/${country}/progress`,
      label: t("progress"),
      hint: t("progressHint"),
    },
    { href: `/${country}/travel`, label: t("travel"), hint: t("travelHint") },
    {
      href: `/${country}/offline`,
      label: t("offline"),
      hint: t("offlineHint"),
    },
    {
      href: `/compare?a=${country}`,
      label: t("compare"),
      hint: t("compareHint"),
    },
    {
      href: `/signs?country=${country}`,
      label: t("signs"),
      hint: t("signsHint"),
    },
  ];

  return (
    <PageMain>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {name}
      </h1>
      {endonym.name !== name && (
        <p lang={endonym.lang} className="mt-1 text-lg text-muted">
          {endonym.name}
        </p>
      )}
      <p className="mt-8">
        <Link href={`/${country}/lessons`} className={primaryButton}>
          {t("start")}
        </Link>
      </p>

      <section aria-labelledby="more" className="mt-12">
        <h2 id="more" className="text-xl font-semibold">
          {t("more")}
        </h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {more.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex min-h-14 flex-col justify-center px-2 py-3 hover:bg-surface"
              >
                <span className="text-lg font-medium">{item.label}</span>
                <span className="text-muted">{item.hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-muted underline underline-offset-4"
        >
          {t("changeCountry")}
        </Link>
      </p>
    </PageMain>
  );
}
