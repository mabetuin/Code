import { z } from "zod";

export const QUESTION_TYPES = ["choice", "true_false"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

const count = z.number().int().positive();

/**
 * A national exam format is configuration, not code (cahier §7). Three pass
 * logics cover the five pilot countries: minimum right answers (FR, NL),
 * maximum errors as a number (IT) or a percentage (ES), penalty points with
 * a "critical questions" rule (DE).
 */
export const examFormatSchema = z
  .object({
    questionCount: count,
    questionTypes: z.array(z.enum(QUESTION_TYPES)).min(1),
    durationMinutes: count.nullable(),
    /** Sum of the question weights an exam must reach (DE: 110). */
    totalPoints: count.optional(),
    pass: z.discriminatedUnion("type", [
      z.object({ type: z.literal("min_correct"), min: count }),
      z.object({ type: z.literal("max_errors"), max: z.number().int().min(0) }),
      z.object({
        type: z.literal("max_error_percent"),
        percent: z.number().int().min(1).max(99),
      }),
      z.object({
        type: z.literal("max_penalty"),
        max: z.number().int().min(0),
        failIfWrong: z.object({ weight: count, count }).optional(),
      }),
    ]),
  })
  .superRefine((f, ctx) => {
    if (f.pass.type === "min_correct" && f.pass.min > f.questionCount) {
      ctx.addIssue({
        code: "custom",
        path: ["pass", "min"],
        message: "seuil supérieur au nombre de questions",
      });
    }
    if (f.pass.type === "max_penalty" && f.totalPoints === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["totalPoints"],
        message: "totalPoints est exigé pour un barème à points",
      });
    }
  });

export type ExamFormat = z.infer<typeof examFormatSchema>;

/**
 * Errors allowed for error-based formats. The Spanish rule rounds a decimal
 * result up to the next integer; integer arithmetic avoids float surprises.
 */
export function maxErrorsAllowed(format: ExamFormat): number | null {
  if (format.pass.type === "max_errors") return format.pass.max;
  if (format.pass.type === "max_error_percent") {
    return Math.ceil((format.questionCount * format.pass.percent) / 100);
  }
  return null;
}
