"use client";

import { useActionState } from "react";
import { importAction } from "../actions";
import { field, label, primary } from "../_ui/styles";

const OUTCOMES = {
  imported: "importé",
  unchanged: "inchangé",
  skipped: "refusé",
} as const;

export function ImportForm() {
  const [report, action, pending] = useActionState(importAction, null);
  return (
    <>
      <form action={action} className="mt-4 flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className={label}>Fichier XLIFF 2.0</span>
          <input
            type="file"
            name="file"
            required
            accept=".xlf,.xliff,application/xliff+xml"
            className={field}
          />
        </label>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Import en cours…" : "Importer"}
        </button>
      </form>
      {report ? (
        report.ok ? (
          <div role="status" className="mt-6">
            <p className="font-medium">
              {report.lines.filter((l) => l.outcome === "imported").length}{" "}
              contenu(s) importé(s) en brouillon, sur {report.lines.length}.
            </p>
            <ul className="mt-2 flex flex-col gap-1">
              {report.lines.map((l) => (
                <li key={l.original}>
                  {l.original} : {OUTCOMES[l.outcome]}
                  {l.stale
                    ? " (périmé : le texte source a changé depuis l'export)"
                    : ""}
                  {l.reason ? ` (${l.reason})` : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p
            role="alert"
            className="mt-6 rounded-lg bg-warn-bg px-4 py-3 font-medium text-warn-fg"
          >
            {report.error}
          </p>
        )
      ) : null}
    </>
  );
}
