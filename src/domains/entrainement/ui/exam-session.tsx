"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useTranslations } from "next-intl";
import { primaryButton, secondaryButton } from "@/design/components/page";
import type { ExamFormat } from "@/domains/examens/domain/format";
import {
  scoreExam,
  type ExamResult,
  type FailReason,
} from "@/domains/examens/domain/scoring";
import { isAnswerCorrect, type Answer } from "../domain/answers";
import type { ClientQuestion } from "../domain/client-question";
import { rightAnswerText } from "./feedback";
import { QuestionCard } from "./question-card";
import { recordExam } from "@/domains/simulation/ui/progress-store";
import { saveAnswers } from "./review-store";

function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * F05 mock exam: the country's number of questions, pass rule and duration
 * (a timer only when the duration is sourced). No corrections before the end,
 * no points, badges, sounds or ads (non-negotiable rule 6).
 */
export function ExamSession({
  questions,
  format,
  country,
}: {
  questions: readonly ClientQuestion[];
  format: ExamFormat;
  country: string;
}) {
  const t = useTranslations("exam");
  const tr = useTranslations("training");
  const [state, setState] = useState<"intro" | "running" | "confirm" | "done">(
    "intro",
  );
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(Answer | null)[]>(() =>
    questions.map(() => null),
  );
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [timeUp, setTimeUp] = useState(false);
  const [result, setResult] = useState<ExamResult | null>(null);

  const finish = (byTimer: boolean) => {
    const checked = questions.map((q, i) => ({
      id: q.id,
      theme: q.theme,
      correct: isAnswerCorrect(q.key, answers[i] ?? null),
      weight: q.weight,
    }));
    const scored = scoreExam(format, checked);
    setResult(scored);
    setTimeUp(byTimer);
    setState("done");
    saveAnswers(country, "exam", checked);
    recordExam(country, scored.passed);
    window.scrollTo({ top: 0 });
  };

  const onTick = useEffectEvent(() => {
    const current = Date.now();
    setNow(current);
    if (deadline !== null && current >= deadline) finish(true);
  });

  useEffect(() => {
    if (deadline === null || state === "done") return;
    const id = window.setInterval(onTick, 1000);
    return () => window.clearInterval(id);
  }, [deadline, state]);

  if (state === "intro") {
    return (
      <p>
        <button
          type="button"
          className={primaryButton}
          onClick={() => {
            if (format.durationMinutes) {
              const start = Date.now();
              setNow(start);
              setDeadline(start + format.durationMinutes * 60_000);
            }
            setState("running");
          }}
        >
          {t("start")}
        </button>
      </p>
    );
  }

  if (state === "done" && result) {
    return (
      <ExamReport
        questions={questions}
        answers={answers}
        result={result}
        timeUp={timeUp}
      />
    );
  }

  const question = questions[index] as ClientQuestion;
  const unanswered = answers.filter((a) => a === null).length;

  return (
    <div>
      {deadline !== null && (
        <p
          className="mb-6 text-lg font-semibold"
          role="timer"
          aria-label={t("timeLeft")}
        >
          <span className="text-muted">{t("timeLeft")}</span>{" "}
          <span className="tabular-nums">{clock(deadline - now)}</span>
        </p>
      )}
      <QuestionCard
        key={question.id}
        question={question}
        position={{ n: index + 1, total: questions.length }}
        answer={answers[index] ?? null}
        onAnswer={(a) =>
          setAnswers((all) => all.map((x, i) => (i === index ? a : x)))
        }
      />
      <div className="mt-6 flex flex-wrap gap-3">
        {index > 0 && (
          <button
            type="button"
            className={secondaryButton}
            onClick={() => setIndex((i) => i - 1)}
          >
            {t("previous")}
          </button>
        )}
        {index < questions.length - 1 && (
          <button
            type="button"
            className={primaryButton}
            onClick={() => setIndex((i) => i + 1)}
          >
            {tr("next")}
          </button>
        )}
        <button
          type="button"
          className={secondaryButton}
          onClick={() => setState("confirm")}
        >
          {t("submit")}
        </button>
      </div>
      {state === "confirm" && (
        <div
          role="alertdialog"
          aria-labelledby="confirm-text"
          className="mt-6 rounded-xl border border-line p-4"
        >
          <p id="confirm-text" className="text-lg">
            {t("confirmSubmit", { count: unanswered })}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className={primaryButton}
              onClick={() => finish(false)}
            >
              {t("confirm")}
            </button>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => setState("running")}
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ExamReport({
  questions,
  answers,
  result,
  timeUp,
}: {
  questions: readonly ClientQuestion[];
  answers: readonly (Answer | null)[];
  result: ExamResult;
  timeUp: boolean;
}) {
  const t = useTranslations("exam");
  const tr = useTranslations("training");
  const reason = (r: FailReason) => {
    switch (r.type) {
      case "too_few_correct":
        return t("reasonTooFew", { correct: r.correct, min: r.min });
      case "too_many_errors":
        return t("reasonTooMany", { errors: r.errors, max: r.max });
      case "too_many_penalty_points":
        return t("reasonPenalty", { penalty: r.penalty, max: r.max });
      case "critical_questions_wrong":
        return t("reasonCritical", { count: r.count, weight: r.weight });
    }
  };
  const labels = { true: tr("true"), false: tr("false") };
  const answerText = (q: ClientQuestion, a: Answer | null) => {
    if (!a) return t("noAnswer");
    if (a.type === "true_false") return a.value ? labels.true : labels.false;
    return a.selected.map((i) => q.choices[i]).join(" · ") || t("noAnswer");
  };

  return (
    <div>
      <div role="status" className="rounded-xl bg-surface p-6">
        {timeUp && <p className="mb-2 font-medium">{t("timeUp")}</p>}
        <p className="text-2xl font-semibold">
          {result.passed ? t("passed") : t("failed")}
        </p>
        <p className="mt-2 text-lg">
          {t("score", { correct: result.correct, total: result.total })}
        </p>
        {result.penalty > 0 && (
          <p className="text-lg">{t("penalty", { penalty: result.penalty })}</p>
        )}
        {result.reasons.length > 0 && (
          <ul className="mt-3 list-disc pl-6">
            {result.reasons.map((r) => (
              <li key={r.type}>{reason(r)}</li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-sm text-muted">{t("notOfficial")}</p>
        <p className="mt-4">
          <button
            type="button"
            className={secondaryButton}
            onClick={() => window.location.reload()}
          >
            {t("again")}
          </button>
        </p>
      </div>

      <h2 className="mt-10 text-2xl font-semibold">{t("corrections")}</h2>
      <ol className="mt-4 divide-y divide-line border-y border-line">
        {questions.map((q, i) => {
          const ok = isAnswerCorrect(q.key, answers[i] ?? null);
          return (
            <li key={q.id} className="py-4" data-correct={ok}>
              <p lang={q.lang} className="font-medium">
                {i + 1}. {q.prompt}
              </p>
              <p className="mt-1">
                {ok ? `✓ ${tr("correct")}` : `✗ ${tr("incorrect")}`} ·{" "}
                {t("yourAnswer")}{" "}
                <span lang={q.lang}>{answerText(q, answers[i] ?? null)}</span>
              </p>
              {!ok && (
                <p>
                  {tr("rightAnswer")}{" "}
                  <strong lang={q.lang}>{rightAnswerText(q, labels)}</strong>
                </p>
              )}
              <p lang={q.lang} className="mt-1 text-muted">
                {q.explanation}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
