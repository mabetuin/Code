import { z } from "zod";
import { reportInputSchema } from "@/domains/editorial/domain/reports";

/** F41: any visitor may report an ad, without an account. */
export const AD_REPORT_REASONS = [
  "blocked_category",
  "misleading",
  "inappropriate",
  "looks_like_content",
  "other",
] as const;

export const AD_REPORT_REASON_LABELS: Record<
  (typeof AD_REPORT_REASONS)[number],
  string
> = {
  blocked_category: "Catégorie exclue (alcool, jeux d'argent, tabac…)",
  misleading: "Trompeuse",
  inappropriate: "Inappropriée pour des élèves",
  looks_like_content: "Se confond avec le contenu",
  other: "Autre",
};

export const adReportInputSchema = z.object({
  pagePath: reportInputSchema.shape.pagePath,
  slot: z.number().int().min(1).max(2),
  reason: z.enum(AD_REPORT_REASONS),
  message: z.string().trim().max(1000),
  website: z.string().max(0).optional(),
});
export type AdReportInput = z.infer<typeof adReportInputSchema>;
