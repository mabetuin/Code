import { eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { examFormats } from "@/db/schema";
import {
  applicableVersion,
  type RuleMode,
} from "@/domains/regles/domain/versions";
import { examFormatSchema, type ExamFormat } from "../domain/format";

export type ExamFormatInForce = {
  format: ExamFormat;
  sourceUrl: string;
  sourceRef: string;
  sourceConsultedAt: string;
  validFrom: string | null;
};

/** The country's exam format in force on `date` (dated like a rule). */
export async function loadExamFormat(
  db: Database,
  countryCode: string,
  date: string,
  mode: RuleMode,
): Promise<ExamFormatInForce | null> {
  const rows = await db
    .select()
    .from(examFormats)
    .where(eq(examFormats.countryCode, countryCode));
  const current = applicableVersion(rows, date, mode);
  if (!current) return null;
  return {
    format: examFormatSchema.parse(current.config),
    sourceUrl: current.sourceUrl,
    sourceRef: current.sourceRef,
    sourceConsultedAt: current.sourceConsultedAt,
    validFrom: current.validFrom,
  };
}
