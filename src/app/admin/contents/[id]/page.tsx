import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { textUnits } from "@/domains/editorial/domain/texts";
import {
  ACTION_LABELS,
  STATUS_LABELS,
  canWrite,
} from "@/domains/editorial/domain/workflow";
import {
  actionsOn,
  itemHistory,
  itemState,
} from "@/domains/editorial/infra/contents-workflow";
import { emailsOf } from "@/domains/editorial/infra/staff-repository";
import { routing } from "@/i18n/routing";
import { contentAction, restoreAction } from "../../actions";
import {
  KIND_LABELS,
  fieldLabel,
  formatDateTime,
  localeLabel,
  scopeLabel,
} from "../../_ui/labels";
import {
  AdminMain,
  Notice,
  Status,
  one,
  primary,
  secondary,
  withStaff,
} from "../../_ui/parts";

export const metadata = { title: "Contenu" };

const EVENT_LABELS: Record<string, string> = {
  "content.edit": "Nouvelle version",
  "content.import": "Import XLIFF",
  "content.restore": "Restauration",
  "content.submit": "Envoi en relecture",
  "content.approve": "Validation",
  "content.reject": "Renvoi en brouillon",
  "content.publish": "Publication",
  "content.archive": "Retrait de la publication",
};

export default async function ContentPage({
  params,
  searchParams,
}: PageProps<"/admin/contents/[id]">) {
  const { id } = await params;
  const search = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  return withStaff(async (staff) => {
    const db = getDb();
    const state = await itemState(db, id);
    if (!state) notFound();
    const { item } = state;
    const actions = actionsOn(state, staff);
    // One main action per screen: the first one the actor can take.
    const firstActionable = actions.findIndex((a) => a.actions.length > 0);
    const history = await itemHistory(db, id);
    const people = await emailsOf(db, [
      ...state.versions.map((v) => v.createdBy),
      ...history.map((e) => e.actorId),
    ]);
    const who = (userId: string | null, fallback: string) =>
      userId ? (people.get(userId) ?? "compte supprimé") : fallback;
    const missing = routing.locales.filter(
      (l) =>
        !state.locales.some((s) => s.version.locale === l) &&
        canWrite(staff.grants, {
          isSource: false,
          scope: state.scope,
          locale: l,
        }),
    );
    return (
      <AdminMain
        title={`${KIND_LABELS[item.kind]} « ${item.slug} »`}
        intro={`${scopeLabel(state.scope)} · langue source : ${localeLabel(item.sourceLocale)}`}
      >
        <Notice ok={one(search, "ok")} err={one(search, "err")} />
        <section aria-labelledby="langues">
          <h2 id="langues" className="text-xl font-semibold">
            Langues
          </h2>
          <ul className="mt-3 flex flex-col divide-y divide-line border-y border-line">
            {state.locales.map((l, index) => {
              const available = actions[index]?.actions ?? [];
              const writable = canWrite(staff.grants, l.context);
              return (
                <li key={l.version.locale} className="flex flex-col gap-3 py-4">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">
                      {localeLabel(l.version.locale)}
                    </span>
                    {l.context.isSource ? (
                      <span className="text-muted">(source)</span>
                    ) : null}
                    <span className="text-muted">
                      version {l.version.number}
                    </span>
                    <Status status={l.version.status} />
                    {l.context.stale ? (
                      <span className="font-semibold">
                        Périmée : le texte source a changé
                      </span>
                    ) : null}
                  </p>
                  {available.length > 0 || writable ? (
                    <div className="flex flex-wrap gap-2">
                      {available.map((action, i) => (
                        <form key={action} action={contentAction}>
                          <input type="hidden" name="itemId" value={item.id} />
                          <input
                            type="hidden"
                            name="versionId"
                            value={l.version.id}
                          />
                          <input type="hidden" name="action" value={action} />
                          <button
                            type="submit"
                            className={
                              i === 0 && index === firstActionable
                                ? primary
                                : secondary
                            }
                          >
                            {action === "approve" &&
                            !l.context.isSource &&
                            l.context.status === "in_review"
                              ? "Valider la relecture"
                              : ACTION_LABELS[action]}
                          </button>
                        </form>
                      ))}
                      {writable ? (
                        <Link
                          href={`/admin/contents/${item.id}/edit?locale=${l.version.locale}`}
                          className={secondary}
                        >
                          Modifier
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {missing.length > 0 ? (
            <p className="mt-4 flex flex-wrap gap-2">
              {missing.map((l) => (
                <Link
                  key={l}
                  href={`/admin/contents/${item.id}/edit?locale=${l}`}
                  className={secondary}
                >
                  Traduire en {localeLabel(l).toLowerCase()}
                </Link>
              ))}
            </p>
          ) : null}
        </section>

        {state.source ? (
          <details className="mt-8">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">
              Texte source actuel
            </summary>
            <dl className="mt-2 flex flex-col gap-3">
              {textUnits(state.source.body).map((u) => (
                <div key={u.path}>
                  <dt className="text-sm text-muted">{fieldLabel(u.path)}</dt>
                  <dd lang={item.sourceLocale}>{u.text}</dd>
                </div>
              ))}
            </dl>
          </details>
        ) : null}

        <section aria-labelledby="versions" className="mt-10">
          <h2 id="versions" className="text-xl font-semibold">
            Toutes les versions
          </h2>
          <p className="mt-1 text-muted">
            Aucune version n&apos;est jamais modifiée. Restaurer copie une
            ancienne version dans un nouveau brouillon (F24).
          </p>
          <ul className="mt-3 flex flex-col divide-y divide-line border-y border-line">
            {state.versions.map((v) => {
              const latest = state.locales.some((l) => l.version.id === v.id);
              const writable = canWrite(staff.grants, {
                isSource: v.locale === item.sourceLocale,
                scope: state.scope,
                locale: v.locale,
              });
              return (
                <li
                  key={v.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3"
                >
                  <span className="font-medium">
                    {localeLabel(v.locale)} {v.number}
                  </span>
                  <span className="text-sm text-muted">
                    {STATUS_LABELS[v.status]}
                  </span>
                  <span className="text-sm text-muted">
                    {formatDateTime(v.createdAt)} ·{" "}
                    {who(
                      v.createdBy,
                      v.author === "back-office"
                        ? "compte supprimé"
                        : `${v.author} (fichier de contenu)`,
                    )}
                  </span>
                  {!latest && writable ? (
                    <form action={restoreAction} className="ml-auto">
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="versionId" value={v.id} />
                      <button type="submit" className={secondary}>
                        Restaurer la version {v.number}
                      </button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="historique" className="mt-10">
          <h2 id="historique" className="text-xl font-semibold">
            Historique
          </h2>
          {history.length === 0 ? (
            <p className="mt-2 text-muted">
              Aucune action depuis le chargement du contenu.
            </p>
          ) : (
            <ol className="mt-3 flex flex-col gap-2">
              {history.map((e) => {
                const detail = (e.detail ?? {}) as {
                  locale?: string;
                  number?: number;
                };
                return (
                  <li key={e.id}>
                    <span className="text-muted">{formatDateTime(e.at)}</span> ·{" "}
                    {EVENT_LABELS[e.action] ?? e.action}
                    {detail.locale
                      ? ` (${localeLabel(detail.locale)} ${detail.number ?? ""})`
                      : ""}{" "}
                    · {who(e.actorId, "compte supprimé")}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </AdminMain>
    );
  });
}
