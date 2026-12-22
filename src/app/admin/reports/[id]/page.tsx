import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  CATEGORY_LABELS,
  REPORT_STATUSES,
  REPORT_STATUS_LABELS,
  canRespond,
} from "@/domains/editorial/domain/reports";
import { reportById } from "@/domains/editorial/infra/reports-repository";
import { answerAction } from "../../actions";
import { formatDateTime, localeLabel, scopeLabel } from "../../_ui/labels";
import {
  AdminMain,
  Notice,
  field,
  label,
  one,
  primary,
  withStaff,
} from "../../_ui/parts";

export const metadata = { title: "Signalement" };

export default async function ReportPage({
  params,
  searchParams,
}: PageProps<"/admin/reports/[id]">) {
  const { id } = await params;
  const search = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  return withStaff(async (staff) => {
    const report = await reportById(getDb(), id);
    if (!report || !canRespond(staff.grants, report.countryCode)) notFound();
    return (
      <AdminMain
        title={`Signalement : ${CATEGORY_LABELS[report.category].toLowerCase()}`}
        intro={`${scopeLabel(report.countryCode ?? "eu")} · ${localeLabel(report.locale)} · reçu le ${formatDateTime(report.createdAt)}`}
      >
        <Notice ok={one(search, "ok")} err={one(search, "err")} />
        <dl className="flex flex-col gap-4">
          <div>
            <dt className={label}>Page</dt>
            <dd>
              <a
                href={report.pagePath}
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                {report.pagePath}
              </a>
            </dd>
          </div>
          <div>
            <dt className={label}>Message</dt>
            <dd lang={report.locale} className="whitespace-pre-line">
              {report.message}
            </dd>
          </div>
          <div>
            <dt className={label}>État</dt>
            <dd>{REPORT_STATUS_LABELS[report.status]}</dd>
          </div>
        </dl>
        <form
          action={answerAction}
          className="mt-8 flex max-w-prose flex-col gap-4"
        >
          <input type="hidden" name="reportId" value={report.id} />
          <label className="flex flex-col gap-1">
            <span className={label}>Nouvel état</span>
            <select
              name="status"
              defaultValue={
                report.status === "received" ? "in_progress" : report.status
              }
              className={field}
            >
              {REPORT_STATUSES.filter((s) => s !== "received").map((s) => (
                <option key={s} value={s}>
                  {REPORT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Réponse publique</span>
            <textarea
              name="answer"
              rows={4}
              maxLength={2000}
              defaultValue={report.answer ?? ""}
              className={field}
            />
          </label>
          <div>
            <button type="submit" className={primary}>
              Enregistrer la réponse
            </button>
          </div>
        </form>
      </AdminMain>
    );
  });
}
