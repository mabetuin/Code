import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageMain } from "@/design/components/page";
import { reportInputSchema } from "@/domains/editorial/domain/reports";
import { ReportForm } from "@/domains/editorial/ui/report-form";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/report">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "report" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** F25: report form, reached from the footer of any page. */
export default async function ReportPage({
  params,
  searchParams,
}: PageProps<"/[locale]/report">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("report");
  const page = (await searchParams).page;
  const checked = reportInputSchema.shape.pagePath.safeParse(page);
  const pagePath = checked.success ? checked.data : `/${locale}`;
  return (
    <PageMain>
      <h1 className="mb-3 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mb-8 max-w-prose text-muted">{t("intro")}</p>
      <ReportForm pagePath={pagePath} />
    </PageMain>
  );
}
