import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { getDb } from "@/db/client";
import { loadConsentAges } from "@/domains/comptes/infra/accounts-repository";
import { LinkSignIn } from "@/domains/comptes/ui/link-sign-in";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/link">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("linkTitle"), robots: { index: false, follow: false } };
}

export default async function LinkPage({
  params,
}: PageProps<"/[locale]/account/link">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("account");
  return (
    <PageMain>
      <BackLink href="/account">{t("title")}</BackLink>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("linkTitle")}
      </h1>
      <LinkSignIn
        locale={locale}
        consentAges={await loadConsentAges(getDb())}
      />
    </PageMain>
  );
}
