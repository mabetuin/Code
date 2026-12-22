import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StorageNote } from "@/domains/comptes/ui/account-sync";
import { BackLink, PageMain } from "@/design/components/page";
import { loadClientPool } from "@/domains/entrainement/ui/load-pool";
import { ReviewSession } from "@/domains/entrainement/ui/review-session";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[country]/review">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "training" });
  return {
    title: `${t("reviewTitle")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/review`),
  };
}

/** F06: spaced review of the mistakes recorded in this browser. */
export default async function ReviewPage({ params }: Props) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("training");
  const pool = await loadClientPool(country, locale);

  return (
    <PageMain>
      <BackLink href={`/${country}`}>{countryName(country, locale)}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("reviewTitle")}
      </h1>
      <p className="mt-3 mb-8 text-lg text-muted">{t("reviewLead")}</p>
      <ReviewSession pool={pool} country={country} />
      <div className="mt-10">
        <StorageNote />
      </div>
    </PageMain>
  );
}
