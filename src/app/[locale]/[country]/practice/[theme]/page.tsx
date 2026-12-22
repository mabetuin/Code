import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StorageNote } from "@/domains/comptes/ui/account-sync";
import { BackLink, PageMain } from "@/design/components/page";
import { isTheme } from "@/domains/contenus/domain/themes";
import { loadClientPool, shuffled } from "@/domains/entrainement/ui/load-pool";
import { PracticeSession } from "@/domains/entrainement/ui/practice-session";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[country]/practice/[theme]">;

const SERIES_SIZE = 10;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country, theme } = await params;
  if (
    !hasLocale(routing.locales, locale) ||
    !isCountryCode(country) ||
    !isTheme(theme)
  )
    return {};
  const tt = await getTranslations({ locale, namespace: "themes" });
  return {
    title: `${tt(theme)} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/practice/${theme}`),
  };
}

/** F04: a series of up to 10 questions of one theme, drawn at random. */
export default async function ThemePracticePage({ params }: Props) {
  const { locale, country, theme } = await params;
  if (
    !hasLocale(routing.locales, locale) ||
    !isCountryCode(country) ||
    !isTheme(theme)
  )
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("training");
  const tt = await getTranslations("themes");
  const pool = await loadClientPool(country, locale);
  const series = shuffled(pool.filter((q) => q.theme === theme)).slice(
    0,
    SERIES_SIZE,
  );

  return (
    <PageMain>
      <BackLink href={`/${country}/practice`}>{t("backToThemes")}</BackLink>
      <h1 className="mb-8 text-3xl font-semibold tracking-tight sm:text-4xl">
        {tt(theme)}
      </h1>
      <PracticeSession
        questions={series}
        country={country}
        restartHref={`/${locale}/${country}/practice/${theme}`}
      />
      <div className="mt-10">
        <StorageNote />
      </div>
    </PageMain>
  );
}
