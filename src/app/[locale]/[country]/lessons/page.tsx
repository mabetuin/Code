import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { getDb } from "@/db/client";
import { listContents } from "@/domains/contenus/infra/contents-repository";
import { LessonList } from "@/domains/contenus/ui/lesson-list";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { getEnv } from "@/env";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/[country]/lessons">): Promise<Metadata> {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country)) return {};
  const t = await getTranslations({ locale, namespace: "lessons" });
  return {
    title: `${t("title")} · ${countryName(country, locale)}`,
    alternates: alternatesFor(locale, `/${country}/lessons`),
  };
}

export default async function LessonsPage({
  params,
}: PageProps<"/[locale]/[country]/lessons">) {
  const { locale, country } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    notFound();
  setRequestLocale(locale);
  const t = await getTranslations("lessons");
  const appEnv = getEnv().APP_ENV;
  const db = getDb();
  const [common, national] = await Promise.all([
    listContents(db, { kind: "lesson", countryCode: null }, locale, appEnv),
    listContents(db, { kind: "lesson", countryCode: country }, locale, appEnv),
  ]);
  const name = countryName(country, locale);

  return (
    <PageMain>
      <BackLink href={`/${country}`}>{name}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>

      <section aria-labelledby="national" className="mt-10">
        <h2 id="national" className="text-xl font-semibold">
          {name}
        </h2>
        <p className="text-muted">{t("national")}</p>
        <LessonList
          lessons={national}
          hrefFor={(slug) => `/${country}/lessons/${slug}`}
          locale={locale}
        />
      </section>

      <section aria-labelledby="common" className="mt-12">
        <h2 id="common" className="text-xl font-semibold">
          {t("common")}
        </h2>
        <p className="text-muted">{t("commonHint")}</p>
        <LessonList
          lessons={common}
          hrefFor={(slug) => `/lessons/${slug}?from=${country}`}
          locale={locale}
        />
      </section>
    </PageMain>
  );
}
