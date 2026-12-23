import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { getDb } from "@/db/client";
import { getContent } from "@/domains/contenus/infra/contents-repository";
import { JsonLd } from "@/design/components/json-ld";
import { lessonJsonLd } from "@/domains/contenus/domain/json-ld";
import { LessonView } from "@/domains/contenus/ui/lesson-view";
import { isCountryCode } from "@/domains/regles/domain/countries";
import { ruleContext } from "@/domains/regles/ui/rule-context";
import { getEnv } from "@/env";
import { alternatesFor } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

type Props = PageProps<"/[locale]/lessons/[slug]">;

async function load({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  const lesson = await getContent(
    getDb(),
    { kind: "lesson", countryCode: null, slug },
    locale,
    getEnv().APP_ENV,
  );
  return lesson ? { locale, slug, lesson } : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const data = await load(props);
  if (!data) return {};
  return {
    title: data.lesson.body.title,
    alternates: alternatesFor(data.locale, `/lessons/${data.slug}`),
  };
}

/** Common-core lesson: one URL for every country; `?from=` only sets the way back. */
export default async function CommonLessonPage(props: Props) {
  const data = await load(props);
  if (!data) notFound();
  setRequestLocale(data.locale);
  const from = (await props.searchParams).from;
  const back =
    typeof from === "string" && isCountryCode(from)
      ? `/${from}/lessons`
      : "/lessons";
  // The common core never cites a national rule: no country rules are loaded.
  const ctx = await ruleContext(null, data.locale);
  const path = `/${data.locale}/lessons/${data.slug}`;
  return (
    <>
      <JsonLd
        data={lessonJsonLd({
          url: new URL(path, getEnv().APP_URL).href,
          title: data.lesson.body.title,
          locale: data.lesson.locale,
        })}
      />
      <LessonView lesson={data.lesson} ctx={ctx} backHref={back} />
    </>
  );
}
