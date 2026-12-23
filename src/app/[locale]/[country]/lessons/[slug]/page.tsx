import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { getDb } from "@/db/client";
import { getContent } from "@/domains/contenus/infra/contents-repository";
import { JsonLd } from "@/design/components/json-ld";
import { lessonJsonLd } from "@/domains/contenus/domain/json-ld";
import { LessonView } from "@/domains/contenus/ui/lesson-view";
import { countryName, isCountryCode } from "@/domains/regles/domain/countries";
import { ruleContext } from "@/domains/regles/ui/rule-context";
import { getEnv } from "@/env";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[country]/lessons/[slug]">;

async function load({ params }: Props) {
  const { locale, country, slug } = await params;
  if (!hasLocale(routing.locales, locale) || !isCountryCode(country))
    return null;
  const lesson = await getContent(
    getDb(),
    { kind: "lesson", countryCode: country, slug },
    locale,
    getEnv().APP_ENV,
  );
  return lesson ? { locale, country, slug, lesson } : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const data = await load(props);
  if (!data) return {};
  return {
    title: data.lesson.body.title,
    alternates: alternatesFor(
      data.locale,
      `/${data.country}/lessons/${data.slug}`,
    ),
  };
}

export default async function NationalLessonPage(props: Props) {
  const data = await load(props);
  if (!data) notFound();
  setRequestLocale(data.locale);
  const ctx = await ruleContext(data.country, data.locale);
  const path = `/${data.locale}/${data.country}/lessons/${data.slug}`;
  return (
    <>
      <JsonLd
        data={lessonJsonLd({
          url: new URL(path, getEnv().APP_URL).href,
          title: data.lesson.body.title,
          locale: data.lesson.locale,
          country: countryName(data.country, data.locale),
        })}
      />
      <LessonView
        lesson={data.lesson}
        ctx={ctx}
        backHref={`/${data.country}/lessons`}
      />
    </>
  );
}
