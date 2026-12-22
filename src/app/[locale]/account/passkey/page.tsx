import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { getDb } from "@/db/client";
import { loadConsentAges } from "@/domains/comptes/infra/accounts-repository";
import { PasskeySignUp } from "@/domains/comptes/ui/passkey-sign-up";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/passkey">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "account" });
  return {
    title: t("passkeyCreateTitle"),
    robots: { index: false, follow: false },
  };
}

export default async function PasskeyPage({
  params,
}: PageProps<"/[locale]/account/passkey">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("account");
  return (
    <PageMain>
      <BackLink href="/account">{t("title")}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("passkeyCreateTitle")}
      </h1>
      <p className="mt-3 mb-8 text-lg text-muted">{t("passkeyCreateLead")}</p>
      <PasskeySignUp
        locale={locale}
        consentAges={await loadConsentAges(getDb())}
      />
    </PageMain>
  );
}
