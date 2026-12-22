"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { primaryButton } from "@/design/components/page";
import { Link } from "@/i18n/navigation";
import { isAnswerCorrect, type Answer } from "../domain/answers";
import type { ClientQuestion } from "../domain/client-question";
import { MASTERY_THRESHOLD, proposePath } from "../domain/placement";
import { isTheme } from "@/domains/contenus/domain/themes";
import { QuestionCard } from "./question-card";
import { saveAnswers } from "./review-store";

/** F02: 20 questions without corrections, then an explained learning path. */
export function PlacementSession({
  questions,
  country,
}: {
  questions: readonly ClientQuestion[];
  country: string;
}) {
  const t = useTranslations("training");
  const tt = useTranslations("themes");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(Answer | null)[]>(() =>
    questions.map(() => null),
  );
  const [done, setDone] = useState(false);

  if (questions.length === 0)
    return <p className="text-lg">{t("noQuestions")}</p>;

  if (done) {
    const results = questions.map((q, i) => ({
      q,
      correct: isAnswerCorrect(q.key, answers[i] ?? null),
    }));
    const themes = [...new Set(questions.map((q) => q.theme))];
    const path = proposePath(
      themes.map((theme) => {
        const own = results.filter((r) => r.q.theme === theme);
        return {
          theme,
          correct: own.filter((r) => r.correct).length,
          total: own.length,
        };
      }),
    );
    return (
      <section aria-labelledby="path">
        <h2 id="path" className="text-2xl font-semibold">
          {t("pathTitle")}
        </h2>
        <p className="mt-2 text-muted">
          {t("pathRule", { percent: Math.round(MASTERY_THRESHOLD * 100) })}
        </p>
        <ol className="mt-6 divide-y divide-line border-y border-line">
          {path.map((step) => (
            <li
              key={step.theme}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div>
                <p className="text-lg font-medium">
                  {isTheme(step.theme) ? tt(step.theme) : step.theme}
                </p>
                <p className="text-muted">
                  {t("themeScore", {
                    correct: step.correct,
                    total: step.total,
                  })}{" "}
                  · {step.toStudy ? t("toStudy") : t("mastered")}
                </p>
              </div>
              {step.toStudy && (
                <Link
                  href={`/${country}/practice/${step.theme}`}
                  className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-medium hover:bg-surface"
                >
                  {t("practiceTheme")}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </section>
    );
  }

  const question = questions[index] as ClientQuestion;
  const last = index === questions.length - 1;
  return (
    <div>
      <QuestionCard
        key={question.id}
        question={question}
        position={{ n: index + 1, total: questions.length }}
        answer={answers[index] ?? null}
        onAnswer={(a) =>
          setAnswers((all) => all.map((x, i) => (i === index ? a : x)))
        }
      />
      <p className="mt-6">
        <button
          type="button"
          className={primaryButton}
          disabled={!answers[index]}
          onClick={() => {
            if (!last) {
              setIndex((i) => i + 1);
              return;
            }
            saveAnswers(
              country,
              "placement",
              questions.map((q, i) => ({
                id: q.id,
                theme: q.theme,
                correct: isAnswerCorrect(q.key, answers[i] ?? null),
              })),
            );
            setDone(true);
          }}
        >
          {last ? t("finish") : t("next")}
        </button>
      </p>
    </div>
  );
}
