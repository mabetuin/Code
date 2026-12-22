import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageMain } from "@/design/components/page";
import { adReportInputSchema } from "@/domains/publicite/domain/reports";
import { AdReportForm } from "@/domains/publicite/ui/ad-report-form";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/ad-report">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "ads" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** F41: reached from the link under each ad. */
export default async function AdReportPage({
  params,
  searchParams,
}: PageProps<"/[locale]/ad-report">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("ads");
  const search = await searchParams;
  const page = adReportInputSchema.shape.pagePath.safeParse(search.page);
  const slot = search.slot === "2" ? 2 : 1;
  return (
    <PageMain>
      <h1 className="mb-3 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mb-8 max-w-prose text-muted">{t("intro")}</p>
      <AdReportForm
        pagePath={page.success ? page.data : `/${locale}`}
        slot={slot}
      />
    </PageMain>
  );
}
