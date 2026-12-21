import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { getDb } from "@/db/client";
import { listContents } from "@/domains/contenus/infra/contents-repository";
import { LessonList } from "@/domains/contenus/ui/lesson-list";
import { getEnv } from "@/env";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/lessons">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "lessons" });
  return { title: t("common"), alternates: alternatesFor(locale, "/lessons") };
}

/** The European common core, valid whatever the country studied. */
export default async function CommonLessonsPage({
  params,
}: PageProps<"/[locale]/lessons">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("lessons");
  const tm = await getTranslations("notFound");
  const lessons = await listContents(
    getDb(),
    { kind: "lesson", countryCode: null },
    locale,
    getEnv().APP_ENV,
  );
  return (
    <PageMain>
      <BackLink href="/">{tm("home")}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("common")}
      </h1>
      <p className="mt-2 text-muted">{t("commonHint")}</p>
      <LessonList
        lessons={lessons}
        hrefFor={(slug) => `/lessons/${slug}`}
        locale={locale}
      />
    </PageMain>
  );
}
