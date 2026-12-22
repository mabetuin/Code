"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { primaryButton, secondaryButton } from "@/design/components/page";
import { isAnswerCorrect, type Answer } from "../domain/answers";
import type { ClientQuestion } from "../domain/client-question";
import { Feedback } from "./feedback";
import { QuestionCard } from "./question-card";
import { saveAnswers } from "./review-store";

/**
 * F04 practice series (and F06 review): one question at a time, checked at
 * once, explained, with the lesson to read again. Every answer updates the
 * review deck. No points, no timer.
 */
export function PracticeSession({
  questions,
  country,
  restartHref,
}: {
  questions: readonly ClientQuestion[];
  country: string;
  /** A new random series: reloading the page draws one. */
  restartHref?: string;
}) {
  const t = useTranslations("training");
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [checked, setChecked] = useState(false);
  const [right, setRight] = useState(0);
  const [done, setDone] = useState(false);

  const question = questions[index];
  if (!question) return <p className="text-lg">{t("noQuestions")}</p>;

  if (done) {
    return (
      <div role="status" className="rounded-xl bg-surface p-6">
        <p className="text-xl font-semibold">
          {t("seriesDone", { correct: right, total: questions.length })}
        </p>
        {restartHref && (
          <p className="mt-4">
            <a href={restartHref} className={secondaryButton}>
              {t("again")}
            </a>
          </p>
        )}
      </div>
    );
  }

  const correct = isAnswerCorrect(question.key, answer);
  const last = index === questions.length - 1;

  return (
    <div>
      <QuestionCard
        key={question.id}
        question={question}
        position={{ n: index + 1, total: questions.length }}
        answer={answer}
        onAnswer={setAnswer}
        reveal={checked}
      />
      {checked && (
        <Feedback question={question} correct={correct} country={country} />
      )}
      <p className="mt-6">
        {!checked ? (
          <button
            type="button"
            className={primaryButton}
            disabled={answer === null}
            onClick={() => {
              setChecked(true);
              if (correct) setRight((r) => r + 1);
              saveAnswers(country, "practice", [
                { id: question.id, theme: question.theme, correct },
              ]);
            }}
          >
            {t("check")}
          </button>
        ) : (
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              if (last) {
                setDone(true);
                return;
              }
              setIndex((i) => i + 1);
              setAnswer(null);
              setChecked(false);
            }}
          >
            {last ? t("finish") : t("next")}
          </button>
        )}
      </p>
    </div>
  );
}
