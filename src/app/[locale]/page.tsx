import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  PILOT_COUNTRIES,
  countryEndonym,
  countryName,
} from "@/domains/regles/domain/countries";
import { secondaryButton } from "@/design/components/page";
import { alternatesFor } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { PageAd } from "@/domains/publicite/ui/page-ads";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  return { alternates: alternatesFor(locale, "/") };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("home");

  return (
    <main
      id="contenu"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl px-5 pt-10 pb-16 sm:pt-16"
    >
      <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance hyphens-auto sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-4 text-lg text-pretty text-muted">{t("lead")}</p>

      <section aria-labelledby="choose-country" className="mt-12">
        <h2 id="choose-country" className="text-xl font-semibold">
          {t("chooseCountry")}
        </h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {PILOT_COUNTRIES.map((code) => {
            const name = countryName(code, locale);
            const endonym = countryEndonym(code);
            return (
              <li key={code}>
                <Link
                  href={`/${code}`}
                  className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 px-2 py-2 hover:bg-surface"
                >
                  <span className="text-lg font-medium">{name}</span>
                  {endonym.name !== name && (
                    <span lang={endonym.lang} className="text-muted">
                      {endonym.name}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="tools" className="mt-12">
        <h2 id="tools" className="text-xl font-semibold">
          {t("tools")}
        </h2>
        <ul className="mt-4 flex flex-wrap gap-3">
          <li>
            <Link href="/compare" className={secondaryButton}>
              {t("compare")}
            </Link>
          </li>
          <li>
            <Link href="/signs" className={secondaryButton}>
              {t("signs")}
            </Link>
          </li>
        </ul>
      </section>

      {/* One slot, at the bottom of the page (specification §6). */}
      <PageAd
        pageType="home"
        slot={1}
        country={null}
        locale={locale}
        pagePath={`/${locale}`}
      />
    </main>
  );
}
