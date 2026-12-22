import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { PageMain } from "@/design/components/page";
import { getDb } from "@/db/client";
import { reportByToken } from "@/domains/editorial/infra/reports-repository";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/report/[token]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "report" });
  return { title: t("trackTitle"), robots: { index: false, follow: false } };
}

/** F25: what the visitor sees with their token; never who answered. */
export default async function ReportTrackingPage({
  params,
}: PageProps<"/[locale]/report/[token]">) {
  const { locale, token } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("report");
  const format = await getFormatter();
  const report = /^[\w-]{20,100}$/.test(token)
    ? await reportByToken(getDb(), token)
    : null;
  return (
    <PageMain>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("trackTitle")}
      </h1>
      {!report ? (
        <p role="alert">{t("unknown")}</p>
      ) : (
        <dl className="flex flex-col gap-6">
          <div>
            <dt className="font-medium">{t("status")}</dt>
            <dd className="text-lg">{t(`statuses.${report.status}`)}</dd>
          </div>
          <div>
            <dt className="font-medium">{t("answer")}</dt>
            <dd className="whitespace-pre-line">
              {report.answer ?? (
                <span className="text-muted">{t("noAnswer")}</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-medium">{t("yourMessage")}</dt>
            <dd className="whitespace-pre-line">{report.message}</dd>
            <dd className="mt-1 text-sm text-muted">
              {t("sentOn", {
                date: format.dateTime(report.createdAt, { dateStyle: "long" }),
              })}{" "}
              · <span className="break-all">{report.pagePath}</span>
            </dd>
          </div>
        </dl>
      )}
    </PageMain>
  );
}
