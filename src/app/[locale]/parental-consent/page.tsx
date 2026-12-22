import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageMain } from "@/design/components/page";
import { ParentalConsent } from "@/domains/comptes/ui/parental-consent";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/parental-consent">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "consent" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** F13: the page a parent opens from the e-mail. No ads (specification §6). */
export default async function ParentalConsentPage({
  params,
}: PageProps<"/[locale]/parental-consent">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("consent");
  return (
    <PageMain>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <ParentalConsent locale={locale} />
    </PageMain>
  );
}
