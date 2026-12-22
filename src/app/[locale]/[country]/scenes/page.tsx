import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import {
  examSecondsPerScene,
  loadClientScenes,
} from "@/domains/simulation/ui/load-scenes";
import { ScenesHome } from "@/domains/simulation/ui/scenes-home";
import { getEnv } from "@/env";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[country]/scenes">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "scenes" });
  return {
    title: `${t("title")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/scenes`),
  };
}

/** F28 to F34: pre-rendered 3D scenes, three modes. */
export default async function ScenesPage({ params }: Props) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("scenes");
  const [scenes, examSeconds] = await Promise.all([
    loadClientScenes(country, locale),
    examSecondsPerScene(country),
  ]);

  return (
    <PageMain>
      <BackLink href={`/${country}`}>{countryName(country, locale)}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-3 text-lg text-muted">{t("lead")}</p>
      <div className="mt-8">
        <ScenesHome
          scenes={scenes}
          country={country}
          examSeconds={examSeconds}
          demo={getEnv().APP_ENV !== "production"}
        />
      </div>
    </PageMain>
  );
}
