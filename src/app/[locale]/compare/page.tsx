import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { isCountryCode } from "@/domains/regles/domain/countries";
import { CompareForm } from "@/domains/regles/ui/compare-form";
import { alternatesFor } from "@/i18n/alternates";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/compare">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "compare" });
  return { title: t("title"), alternates: alternatesFor(locale, "/compare") };
}

/** F07 entry point: choosing two countries leads to a stable URL /compare/a/b. */
export default async function ComparePage({
  params,
  searchParams,
}: PageProps<"/[locale]/compare">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { a, b } = await searchParams;
  const first = typeof a === "string" && isCountryCode(a) ? a : undefined;
  const second = typeof b === "string" && isCountryCode(b) ? b : undefined;
  if (first && second && first !== second) {
    redirect({ href: `/compare/${first}/${second}`, locale });
  }
  const t = await getTranslations("compare");
  const tm = await getTranslations("notFound");

  return (
    <PageMain>
      <BackLink href="/">{tm("home")}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-3 mb-8 text-lg text-muted">{t("lead")}</p>
      {first && second && first === second && (
        <p
          role="alert"
          className="mb-6 rounded-lg bg-warn-bg px-4 py-3 text-warn-fg"
        >
          {t("sameCountry")}
        </p>
      )}
      <CompareForm locale={locale} a={first} b={second} />
    </PageMain>
  );
}
