"use client";

import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { languageName } from "@/i18n/format";
import type { Answer } from "../domain/answers";
import type { ClientQuestion } from "../domain/client-question";

type Props = {
  question: ClientQuestion;
  position: { n: number; total: number };
  answer: Answer | null;
  onAnswer: (answer: Answer) => void;
  /** After checking: show which choices were right. */
  reveal?: boolean;
};

const option =
  "flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-line px-4 py-3 has-[:checked]:border-accent has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent";

/** One question as an accessible fieldset: checkboxes (one or more answers) or true/false radios. */
export function QuestionCard({
  question,
  position,
  answer,
  onAnswer,
  reveal = false,
}: Props) {
  const t = useTranslations("training");
  const locale = useLocale();
  const name = useId();
  const selected = answer?.type === "choice" ? answer.selected : [];

  const isRight = (i: number) =>
    question.key.type === "choice" && question.key.correct.includes(i);
  const rightTf =
    question.key.type === "true_false" ? question.key.isTrue : null;

  return (
    <fieldset className="min-w-0" disabled={reveal}>
      <legend className="mb-4 w-full">
        <span className="block text-sm text-muted">
          {t("question", position)}
        </span>
        {question.lang !== locale && (
          <span className="mt-1 block text-sm text-muted">
            {t("shownIn", { language: languageName(question.lang, locale) })}
          </span>
        )}
        <span
          lang={question.lang}
          className="mt-1 block text-xl font-semibold text-pretty"
        >
          {question.prompt}
        </span>
      </legend>

      {question.type === "choice" ? (
        <>
          <p className="mb-3 text-sm text-muted">{t("chooseMany")}</p>
          <ul className="space-y-2">
            {question.choices.map((text, i) => (
              <li key={i}>
                <label
                  className={`${option} ${reveal && isRight(i) ? "border-accent bg-surface" : ""}`}
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-5 shrink-0 accent-[var(--accent)]"
                    checked={selected.includes(i)}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...selected, i]
                        : selected.filter((x) => x !== i);
                      onAnswer({
                        type: "choice",
                        selected: next.sort((a, b) => a - b),
                      });
                    }}
                  />
                  <span lang={question.lang} className="text-lg">
                    {text}
                    {reveal && isRight(i) && (
                      <span className="ml-2 font-semibold text-accent">
                        ✓ {t("correct")}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <ul className="flex flex-wrap gap-3">
          {[true, false].map((value) => (
            <li key={String(value)}>
              <label
                className={`${option} min-w-32 ${reveal && rightTf === value ? "border-accent bg-surface" : ""}`}
              >
                <input
                  type="radio"
                  name={name}
                  className="mt-1 size-5 shrink-0 accent-[var(--accent)]"
                  checked={
                    answer?.type === "true_false" && answer.value === value
                  }
                  onChange={() => onAnswer({ type: "true_false", value })}
                />
                <span className="text-lg">
                  {value ? t("true") : t("false")}
                  {reveal && rightTf === value && (
                    <span className="ml-2 font-semibold text-accent">✓</span>
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
