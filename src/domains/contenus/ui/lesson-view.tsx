import { getTranslations } from "next-intl/server";
import { BackLink, PageMain } from "@/design/components/page";
import { RuleList } from "@/domains/regles/ui/rule-list";
import { RuleText } from "@/domains/regles/ui/rule-text";
import {
  plainRuleText,
  type RuleContext,
} from "@/domains/regles/ui/rule-context";
import { languageName } from "@/i18n/format";
import { ruleKeysOf, type LessonBody } from "../domain/bodies";
import type { ResolvedContent } from "../infra/contents-repository";
import { LessonAudio } from "./lesson-audio";

function sentencesOf(body: LessonBody, ctx: RuleContext): string[] {
  const texts = [
    body.title,
    ...body.sections.flatMap((s) => [s.heading, ...s.paragraphs]),
  ];
  return texts
    .map((t) => plainRuleText(t, ctx))
    .flatMap((t) => t.split(/(?<=[.!?])\s+/))
    .filter(Boolean);
}

/** F03: short lesson with illustrations, audio, captions and the full text as transcript. */
export async function LessonView({
  lesson,
  ctx,
  backHref,
}: {
  lesson: ResolvedContent<"lesson">;
  ctx: RuleContext;
  backHref: string;
}) {
  const t = await getTranslations({ locale: ctx.locale, namespace: "lesson" });
  const tl = await getTranslations({
    locale: ctx.locale,
    namespace: "lessons",
  });
  const body = lesson.body;
  const cited = ruleKeysOf("lesson", body)
    .map((key) => ctx.rules.get(key))
    .filter((r) => r !== undefined);

  return (
    <PageMain>
      <BackLink href={backHref}>{tl("all")}</BackLink>
      {lesson.locale !== lesson.requestedLocale && (
        <p className="mb-6 rounded-lg bg-surface px-4 py-3">
          {t("fallback", { shown: languageName(lesson.locale, ctx.locale) })}
        </p>
      )}
      <article lang={lesson.locale}>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {body.title}
        </h1>
        <p className="mt-2 text-muted" lang={ctx.locale}>
          {tl("minutes", { count: body.minutes })}
        </p>
        <p className="mt-4 text-lg text-pretty">{body.summary}</p>

        <LessonAudio
          lang={lesson.locale}
          sentences={sentencesOf(body, ctx)}
          labels={{
            listen: t("listen"),
            pause: t("pause"),
            resume: t("resume"),
            stop: t("stop"),
            captions: t("captions"),
            help: t("audioHelp"),
          }}
        />

        {body.sections.map((section) => (
          <section key={section.heading} className="mt-10">
            <h2 className="text-2xl font-semibold">{section.heading}</h2>
            {section.paragraphs.map((p) => (
              <p key={p} className="mt-3 text-lg leading-relaxed text-pretty">
                <RuleText text={p} ctx={ctx} />
              </p>
            ))}
            {section.illustration && (
              // eslint-disable-next-line @next/next/no-img-element -- static SVG, no optimisation needed
              <img
                src={section.illustration.src}
                alt={section.illustration.alt}
                width={320}
                height={200}
                className="mt-6 h-auto w-full max-w-md rounded-xl border border-line"
              />
            )}
          </section>
        ))}
      </article>

      {cited.length > 0 && (
        <section className="mt-14" aria-labelledby="cited-rules">
          <h2 id="cited-rules" className="mb-4 text-xl font-semibold">
            {t("rulesUsed")}
          </h2>
          <RuleList rules={cited} ctx={ctx} />
        </section>
      )}
    </PageMain>
  );
}
