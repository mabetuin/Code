import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StorageNote } from "@/domains/comptes/ui/account-sync";
import { BackLink, PageMain } from "@/design/components/page";
import { pickPlacement } from "@/domains/entrainement/domain/placement";
import { loadClientPool } from "@/domains/entrainement/ui/load-pool";
import { PlacementSession } from "@/domains/entrainement/ui/placement-session";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[country]/placement">;

const PLACEMENT_SIZE = 20;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "training" });
  return {
    title: `${t("placementTitle")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/placement`),
  };
}

/** F02: 20 questions spread over the themes, then a proposed path. */
export default async function PlacementPage({ params }: Props) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("training");
  const pool = await loadClientPool(country, locale);
  const ids = pickPlacement(pool, PLACEMENT_SIZE, Math.random);
  const questions = ids
    .map((id) => pool.find((q) => q.id === id))
    .filter((q) => q !== undefined);

  return (
    <PageMain>
      <BackLink href={`/${country}`}>{countryName(country, locale)}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("placementTitle")}
      </h1>
      <p className="mt-3 mb-8 text-lg text-muted">
        {t("placementLead", { count: questions.length })}
      </p>
      <PlacementSession questions={questions} country={country} />
      <div className="mt-10">
        <StorageNote />
      </div>
    </PageMain>
  );
}
