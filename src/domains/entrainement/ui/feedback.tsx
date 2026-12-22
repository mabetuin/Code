"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { ClientQuestion } from "../domain/client-question";

export function lessonHref(
  question: ClientQuestion,
  country: string,
): string | null {
  if (!question.lesson) return null;
  return question.lesson.countryCode
    ? `/${question.lesson.countryCode}/lessons/${question.lesson.slug}`
    : `/lessons/${question.lesson.slug}?from=${country}`;
}

export function rightAnswerText(
  question: ClientQuestion,
  labels: { true: string; false: string },
): string {
  if (question.key.type === "true_false")
    return question.key.isTrue ? labels.true : labels.false;
  return question.key.correct.map((i) => question.choices[i]).join(" · ");
}

/** F04: immediate correction, explanation and the lesson to read again. */
export function Feedback({
  question,
  correct,
  country,
}: {
  question: ClientQuestion;
  correct: boolean;
  country: string;
}) {
  const t = useTranslations("training");
  const href = lessonHref(question, country);
  return (
    <div role="status" className="mt-6 rounded-xl border border-line p-4">
      <p className={`text-lg font-semibold ${correct ? "text-accent" : ""}`}>
        {correct ? `✓ ${t("correct")}` : `✗ ${t("incorrect")}`}
      </p>
      {!correct && (
        <p className="mt-2">
          {t("rightAnswer")}{" "}
          <strong lang={question.lang}>
            {rightAnswerText(question, { true: t("true"), false: t("false") })}
          </strong>
        </p>
      )}
      <p lang={question.lang} className="mt-2 text-pretty">
        {question.explanation}
      </p>
      {href && (
        <p className="mt-3">
          <Link
            href={href}
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            {t("readLesson")}
          </Link>
        </p>
      )}
    </div>
  );
}
