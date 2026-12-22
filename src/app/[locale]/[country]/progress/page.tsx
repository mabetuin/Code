import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StorageNote } from "@/domains/comptes/ui/account-sync";
import { BackLink, PageMain } from "@/design/components/page";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { ProgressView } from "@/domains/simulation/ui/progress-view";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[country]/progress">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "progress" });
  return {
    title: `${t("title")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/progress`),
  };
}

/** F31, F32: progress kept in this browser. */
export default async function ProgressPage({ params }: Props) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("progress");

  return (
    <PageMain>
      <BackLink href={`/${country}`}>{countryName(country, locale)}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-3 text-lg text-muted">{t("lead")}</p>
      <div className="mt-8">
        <ProgressView country={country} />
      </div>
      <div className="mt-8">
        <StorageNote />
      </div>
    </PageMain>
  );
}
