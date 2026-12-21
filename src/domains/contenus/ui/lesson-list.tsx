import type { Locale } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { ResolvedContent } from "../infra/contents-repository";

export async function LessonList({
  lessons,
  hrefFor,
  locale,
}: {
  lessons: ResolvedContent<"lesson">[];
  hrefFor: (slug: string) => string;
  locale: Locale;
}) {
  const t = await getTranslations({ locale, namespace: "lessons" });
  if (lessons.length === 0)
    return <p className="mt-4 text-muted">{t("empty")}</p>;
  return (
    <ul className="mt-4 divide-y divide-line border-y border-line">
      {lessons.map((lesson) => (
        <li key={lesson.item.id}>
          <Link
            href={hrefFor(lesson.item.slug)}
            className="flex min-h-14 flex-wrap items-baseline justify-between gap-x-4 px-2 py-3 hover:bg-surface"
          >
            <span lang={lesson.locale} className="text-lg font-medium">
              {lesson.body.title}
            </span>
            <span className="text-muted">
              {t("minutes", { count: lesson.body.minutes })}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
