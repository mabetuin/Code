import type { Database } from "@/db/client";
import { contentHash } from "@/domains/contenus/domain/versions";
import { routing } from "@/i18n/routing";
import { textUnits } from "../domain/texts";
import {
  XliffError,
  buildXliff,
  parseXliff,
  type XliffFile,
} from "../domain/xliff";
import {
  itemState,
  listItemStates,
  writeTexts,
  type Actor,
} from "./contents-workflow";

/**
 * Exports the texts of a scope written in `srcLang`, for translation into
 * `trgLang`. The current translation, when there is one, is the target.
 */
export async function exportXliff(
  db: Database,
  input: { scope: string; srcLang: string; trgLang: string },
): Promise<{ xml: string; files: number }> {
  const states = await listItemStates(db, { scope: input.scope });
  const files: XliffFile[] = [];
  for (const state of states) {
    if (state.item.sourceLocale !== input.srcLang || !state.source) continue;
    const own = state.locales.find(
      (l) => l.version.locale === input.trgLang,
    )?.version;
    const targets = new Map(
      (own ? textUnits(own.body) : []).map((u) => [u.path, u.text]),
    );
    files.push({
      itemId: state.item.id,
      original: [state.item.kind, state.scope, state.item.slug].join("/"),
      sourceHash: contentHash(state.source.body),
      units: textUnits(state.source.body).map((u) => ({
        id: u.path,
        source: u.text,
        target: targets.get(u.path) ?? null,
      })),
    });
  }
  return {
    xml: buildXliff({ srcLang: input.srcLang, trgLang: input.trgLang, files }),
    files: files.length,
  };
}

export type ImportLine = {
  original: string;
  outcome: "imported" | "unchanged" | "skipped";
  /** Imported from an older source text: marked stale until redone (F23). */
  stale?: boolean;
  reason?: string;
};

export type ImportReport =
  | { ok: true; trgLang: string; lines: ImportLine[] }
  | { ok: false; error: string };

/** Each file becomes a new draft translation, refused one by one if wrong. */
export async function importXliff(
  db: Database,
  input: { xml: string; actor: Actor },
): Promise<ImportReport> {
  let doc;
  try {
    doc = parseXliff(input.xml);
  } catch (error) {
    if (error instanceof XliffError) return { ok: false, error: error.message };
    throw error;
  }
  if (!(routing.locales as readonly string[]).includes(doc.trgLang)) {
    return { ok: false, error: `Langue cible inconnue : ${doc.trgLang}` };
  }
  const lines: ImportLine[] = [];
  for (const file of doc.files) {
    const line = (
      outcome: ImportLine["outcome"],
      extra: Partial<ImportLine> = {},
    ) => lines.push({ original: file.original, outcome, ...extra });
    const state = /^[0-9a-f-]{36}$/.test(file.itemId)
      ? await itemState(db, file.itemId)
      : null;
    if (!state?.source) {
      line("skipped", { reason: "contenu inconnu" });
      continue;
    }
    if (
      state.item.sourceLocale !== doc.srcLang ||
      doc.trgLang === doc.srcLang
    ) {
      line("skipped", { reason: "langues sans rapport avec ce contenu" });
      continue;
    }
    const targets = new Map(
      file.units
        .filter((u) => u.target !== null && u.target.trim() !== "")
        .map((u) => [u.id, u.target as string]),
    );
    const missing = textUnits(state.source.body).filter(
      (u) => !targets.has(u.path),
    );
    if (missing.length > 0) {
      line("skipped", {
        reason: `${missing.length} texte(s) sans traduction, dont « ${missing[0]?.path} »`,
      });
      continue;
    }
    const result = await writeTexts(db, {
      itemId: state.item.id,
      locale: doc.trgLang,
      texts: Object.fromEntries(targets),
      actor: input.actor,
      sourceHash: file.sourceHash,
      event: "content.import",
    });
    const stale = file.sourceHash !== contentHash(state.source.body);
    if (result.ok) line("imported", { stale });
    else if (result.reason === "unchanged") line("unchanged");
    else
      line("skipped", {
        reason:
          IMPORT_REASONS[result.reason] +
          (result.detail ? ` (${result.detail})` : ""),
      });
  }
  return { ok: true, trgLang: doc.trgLang, lines };
}

const IMPORT_REASONS: Record<string, string> = {
  unknown: "contenu inconnu",
  forbidden: "votre rôle ne couvre pas cette langue",
  no_source: "pas de texte source",
  invalid_body: "texte refusé",
  rules_changed: "les règles citées ({{rule:…}}) diffèrent de la source",
};
