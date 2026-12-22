import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StorageNote } from "@/domains/comptes/ui/account-sync";
import { BackLink, PageMain } from "@/design/components/page";
import { THEMES } from "@/domains/contenus/domain/themes";
import { loadClientPool } from "@/domains/entrainement/ui/load-pool";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { alternatesFor } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[country]/practice">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "training" });
  return {
    title: `${t("practiceTitle")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/practice`),
  };
}

/** F04: practice by theme; the eight chapters, with their number of questions. */
export default async function PracticePage({ params }: Props) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("training");
  const tt = await getTranslations("themes");
  const pool = await loadClientPool(country, locale);
  const name = countryName(country, locale);

  return (
    <PageMain>
      <BackLink href={`/${country}`}>{name}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("practiceTitle")}
      </h1>
      <p className="mt-3 text-lg text-muted">{t("practiceLead")}</p>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {THEMES.map((theme) => {
          const count = pool.filter((q) => q.theme === theme).length;
          return (
            <li key={theme}>
              {count > 0 ? (
                <Link
                  href={`/${country}/practice/${theme}`}
                  className="flex min-h-14 flex-wrap items-baseline justify-between gap-x-4 px-2 py-3 hover:bg-surface"
                >
                  <span className="text-lg font-medium">{tt(theme)}</span>
                  <span className="text-muted">
                    {t("questionsCount", { count })}
                  </span>
                </Link>
              ) : (
                <p className="flex min-h-14 flex-wrap items-baseline justify-between gap-x-4 px-2 py-3 text-muted">
                  <span className="text-lg">{tt(theme)}</span>
                  <span>{t("questionsCount", { count })}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-6">
        <StorageNote />
      </div>
    </PageMain>
  );
}
