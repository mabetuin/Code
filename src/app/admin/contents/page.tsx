import Link from "next/link";
import { z } from "zod";
import { getDb } from "@/db/client";
import { SCOPES } from "@/domains/editorial/domain/roles";
import { listItemStates } from "@/domains/editorial/infra/contents-workflow";
import { KIND_LABELS, SCOPE_OPTIONS, localeLabel } from "../_ui/labels";
import {
  AdminMain,
  Status,
  field,
  label,
  one,
  secondary,
  withStaff,
} from "../_ui/parts";

export const metadata = { title: "Contenus" };

const KINDS = Object.keys(KIND_LABELS) as (keyof typeof KIND_LABELS)[];

export default async function ContentsPage({
  searchParams,
}: PageProps<"/admin/contents">) {
  const search = await searchParams;
  const scope = z.enum(SCOPES).catch("fr").parse(one(search, "scope"));
  const kind = z.enum(KINDS).catch("lesson").parse(one(search, "kind"));
  return withStaff(async () => {
    const states = await listItemStates(getDb(), { scope, kind });
    return (
      <AdminMain
        title="Contenus"
        intro="Chaque langue a ses versions. « Périmée » : la traduction vient d'un texte source qui a changé depuis (F23)."
      >
        <form method="get" className="mb-8 flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1">
            <span className={label}>Pays</span>
            <select name="scope" defaultValue={scope} className={field}>
              {SCOPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Type</span>
            <select name="kind" defaultValue={kind} className={field}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={secondary}>
            Afficher
          </button>
        </form>
        {states.length === 0 ? (
          <p>Aucun contenu de ce type pour ce pays.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {states.map((s) => (
              <li key={s.item.id} className="py-3">
                <Link
                  href={`/admin/contents/${s.item.id}`}
                  className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
                >
                  {s.item.slug}
                </Link>
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {s.locales.map((l) => (
                    <li
                      key={l.version.locale}
                      className="flex items-center gap-2"
                    >
                      <span>{localeLabel(l.version.locale)}</span>
                      <Status status={l.version.status} />
                      {l.context.stale ? (
                        <span className="font-semibold">Périmée</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </AdminMain>
    );
  });
}
