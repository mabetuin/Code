import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { getDb } from "@/db/client";
import { drawExam, loadClientPool } from "@/domains/entrainement/ui/load-pool";
import { ExamSession } from "@/domains/entrainement/ui/exam-session";
import { ExamAssemblyError } from "@/domains/examens/domain/assembly";
import {
  maxErrorsAllowed,
  type ExamFormat,
} from "@/domains/examens/domain/format";
import { loadExamFormat } from "@/domains/examens/infra/exam-formats-repository";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { PILOT_TIME_ZONE, isoDateIn } from "@/domains/regles/domain/dates";
import { ruleModeFor } from "@/domains/regles/infra/rules-repository";
import { getEnv } from "@/env";
import { alternatesFor } from "@/i18n/alternates";
import { formatDate } from "@/i18n/format";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[country]/exam">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "exam" });
  return {
    title: `${t("title")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/exam`),
  };
}

/** F05: a mock exam following the country's format, scoring and duration. No game element, no ads. */
export default async function ExamPage({ params }: Props) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("exam");
  const tr = await getTranslations("rules");
  const name = countryName(country, locale);
  const today = isoDateIn(PILOT_TIME_ZONE, new Date());
  const inForce = await loadExamFormat(
    getDb(),
    country,
    today,
    ruleModeFor(getEnv().APP_ENV),
  );

  const header = (
    <>
      <BackLink href={`/${country}`}>{name}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
    </>
  );
  if (!inForce) {
    return (
      <PageMain>
        {header}
        <p className="mt-6 text-lg">{t("noFormat")}</p>
      </PageMain>
    );
  }

  const format = inForce.format;
  const pool = await loadClientPool(country, locale);
  let questions;
  try {
    questions = drawExam(format, pool);
  } catch (error) {
    if (!(error instanceof ExamAssemblyError)) throw error;
    return (
      <PageMain>
        {header}
        <p className="mt-6 text-lg">{t("unavailable")}</p>
      </PageMain>
    );
  }

  return (
    <PageMain>
      {header}
      <ul className="mt-6 space-y-1 text-lg">
        <li>{t("count", { count: format.questionCount })}</li>
        <li>{passRule(format, t)}</li>
        {format.pass.type === "max_penalty" && format.pass.failIfWrong && (
          <li>
            {t("ruleCritical", {
              count: format.pass.failIfWrong.count,
              weight: format.pass.failIfWrong.weight,
            })}
          </li>
        )}
        <li>
          {format.durationMinutes
            ? t("duration", { minutes: format.durationMinutes })
            : t("durationUnknown")}
        </li>
      </ul>
      <div className="mt-3 text-sm text-muted">
        <p>
          {t("source")}{" "}
          <a
            href={inForce.sourceUrl}
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            {inForce.sourceRef}
          </a>
        </p>
        <p>
          {tr("consulted", {
            date: formatDate(inForce.sourceConsultedAt, locale),
          })}
        </p>
      </div>
      <p className="mt-2 mb-8 text-sm text-muted">{t("notOfficial")}</p>
      <ExamSession questions={questions} format={format} country={country} />
    </PageMain>
  );
}

function passRule(
  format: ExamFormat,
  t: Awaited<ReturnType<typeof getTranslations<"exam">>>,
): string {
  const p = format.pass;
  switch (p.type) {
    case "min_correct":
      return t("ruleMinCorrect", { min: p.min, count: format.questionCount });
    case "max_errors":
      return t("ruleMaxErrors", { max: p.max });
    case "max_error_percent":
      return t("ruleMaxPercent", {
        percent: p.percent,
        max: maxErrorsAllowed(format) ?? 0,
        count: format.questionCount,
      });
    case "max_penalty":
      return t("rulePenalty", { max: p.max });
  }
}
