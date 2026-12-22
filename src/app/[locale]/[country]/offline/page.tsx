import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { alternatesFor } from "@/i18n/alternates";
import { languageEndonym } from "@/i18n/language-names";
import { routing } from "@/i18n/routing";
import { OfflineModule } from "@/offline/offline-module";

type Props = PageProps<"/[locale]/[country]/offline">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "offline" });
  return {
    title: `${t("title")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/offline`),
  };
}

/** F08: use a country's module without a network. */
export default async function OfflinePage({ params }: Props) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("offline");
  const name = countryName(country, locale);

  return (
    <PageMain>
      <BackLink href={`/${country}`}>{name}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-3 mb-8 text-lg text-muted">
        {t("lead", { country: name, language: languageEndonym(locale) })}
      </p>
      <OfflineModule country={country} locale={locale} />
      <p className="mt-10 text-sm text-muted">{t("progressNote")}</p>
    </PageMain>
  );
}
