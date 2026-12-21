import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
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
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) {
    notFound();
  }
  setRequestLocale(locale);
  const t = await getTranslations("country");
  const name = countryName(country, locale);
  const endonym = countryEndonym(country);

  return (
    <main
      id="contenu"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl px-5 pt-10 pb-16 sm:pt-16"
    >
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {name}
      </h1>
      {endonym.name !== name && (
        <p lang={endonym.lang} className="mt-1 text-lg text-muted">
          {endonym.name}
        </p>
      )}
      <p className="mt-6 text-lg text-pretty">{t("inPreparation")}</p>
      <p className="mt-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-medium hover:bg-surface"
        >
          {t("changeCountry")}
        </Link>
      </p>
    </main>
  );
}
