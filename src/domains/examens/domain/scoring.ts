import { maxErrorsAllowed, type ExamFormat } from "./format";

/** One question of a finished exam. An unanswered question is not correct. */
export type Outcome = { correct: boolean; weight: number };

export type FailReason =
  | { type: "too_few_correct"; correct: number; min: number }
  | { type: "too_many_errors"; errors: number; max: number }
  | { type: "too_many_penalty_points"; penalty: number; max: number }
  | { type: "critical_questions_wrong"; weight: number; count: number };

export type ExamResult = {
  passed: boolean;
  total: number;
  correct: number;
  errors: number;
  /** Sum of the weights of wrong answers (penalty formats only, else 0). */
  penalty: number;
  reasons: FailReason[];
};

/** F05: applies the country's pass rule to the outcomes. Pure, no I/O. */
export function scoreExam(
  format: ExamFormat,
  outcomes: readonly Outcome[],
): ExamResult {
  // Questions never reached (time over) count as wrong.
  const missing = Math.max(0, format.questionCount - outcomes.length);
  const correct = outcomes.filter((o) => o.correct).length;
  const errors = outcomes.length - correct + missing;
  const reasons: FailReason[] = [];
  let penalty = 0;

  const rule = format.pass;
  if (rule.type === "min_correct" && correct < rule.min) {
    reasons.push({ type: "too_few_correct", correct, min: rule.min });
  }
  if (rule.type === "max_errors" || rule.type === "max_error_percent") {
    const max = maxErrorsAllowed(format) as number;
    if (errors > max) reasons.push({ type: "too_many_errors", errors, max });
  }
  if (rule.type === "max_penalty") {
    const wrong = outcomes.filter((o) => !o.correct);
    penalty = wrong.reduce((sum, o) => sum + o.weight, 0);
    if (penalty > rule.max) {
      reasons.push({ type: "too_many_penalty_points", penalty, max: rule.max });
    }
    if (rule.failIfWrong) {
      const { weight, count } = rule.failIfWrong;
      if (wrong.filter((o) => o.weight === weight).length >= count) {
        reasons.push({ type: "critical_questions_wrong", weight, count });
      }
    }
  }
  return {
    passed: reasons.length === 0,
    total: format.questionCount,
    correct,
    errors,
    penalty,
    reasons,
  };
}
