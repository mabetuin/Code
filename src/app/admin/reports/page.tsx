import Link from "next/link";
import { getDb } from "@/db/client";
import {
  CATEGORY_LABELS,
  REPORT_STATUS_LABELS,
} from "@/domains/editorial/domain/reports";
import { listReports } from "@/domains/editorial/infra/reports-repository";
import { formatDateTime, scopeLabel } from "../_ui/labels";
import { AdminMain, withStaff } from "../_ui/parts";

export const metadata = { title: "Signalements" };

export default async function ReportsPage() {
  return withStaff(async (staff) => {
    const reports = await listReports(getDb(), staff.grants);
    return (
      <AdminMain
        title="Signalements"
        intro="Erreurs signalées par les visiteurs sur les pages de vos pays (F25). Votre réponse est publique : la personne la lit avec son lien de suivi."
      >
        {reports.length === 0 ? (
          <p>Aucun signalement pour vos pays.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {reports.map((r) => (
              <li key={r.id} className="py-3">
                <Link
                  href={`/admin/reports/${r.id}`}
                  className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
                >
                  {CATEGORY_LABELS[r.category]} · {r.pagePath}
                </Link>
                <p className="text-sm text-muted">
                  {REPORT_STATUS_LABELS[r.status]} ·{" "}
                  {scopeLabel(r.countryCode ?? "eu")} ·{" "}
                  {formatDateTime(r.createdAt)}
                </p>
                <p className="mt-1 line-clamp-2">{r.message}</p>
              </li>
            ))}
          </ul>
        )}
      </AdminMain>
    );
  });
}
