import Link from "next/link";
import { z } from "zod";
import { getDb } from "@/db/client";
import { can } from "@/domains/editorial/domain/roles";
import { checkRuleAction } from "@/domains/editorial/domain/workflow";
import {
  listAffectedContents,
  listRulesOf,
} from "@/domains/editorial/infra/rules-workflow";
import { emailsOf } from "@/domains/editorial/infra/staff-repository";
import { PILOT_COUNTRIES } from "@/domains/regles/domain/countries";
import {
  formatRuleValue,
  parseRuleValue,
} from "@/domains/regles/domain/values";
import { ruleAction, scheduleAction } from "../actions";
import { KIND_LABELS, formatDate, scopeLabel } from "../_ui/labels";
import {
  AdminMain,
  Notice,
  Status,
  field,
  label,
  one,
  primary,
  secondary,
  withStaff,
} from "../_ui/parts";

export const metadata = { title: "Règles" };

const WORDS = {
  none: "aucune limite générale",
  prohibited: "interdit",
  unknown: "à confirmer (sans source)",
};

export default async function RulesPage({
  searchParams,
}: PageProps<"/admin/rules">) {
  const search = await searchParams;
  const country = z
    .enum(PILOT_COUNTRIES)
    .catch("fr")
    .parse(one(search, "country"));
  return withStaff(async (staff) => {
    const db = getDb();
    const rules = await listRulesOf(db, country);
    const people = await emailsOf(
      db,
      rules.flatMap((r) => r.versions.map((v) => v.createdBy)),
    );
    const mayWrite =
      can(staff.grants, "author", { country }) ||
      can(staff.grants, "expert", { country });
    const scheduled = one(search, "rule");
    const affectedRule = scheduled
      ? rules.find((r) => r.key === scheduled)
      : undefined;
    const affected = affectedRule
      ? await listAffectedContents(db, affectedRule.id)
      : [];
    const today = new Date().toISOString().slice(0, 10);
    return (
      <AdminMain
        title={`Règles : ${scopeLabel(country)}`}
        intro="Chaque règle est un objet daté et sourcé (F20). Un changement programmé ferme la version en cours à sa date et repasse les traductions des contenus qui la citent à « à revoir » (F21)."
      >
        <form method="get" className="mb-8 flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1">
            <span className={label}>Pays</span>
            <select name="country" defaultValue={country} className={field}>
              {PILOT_COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {scopeLabel(c)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={secondary}>
            Afficher
          </button>
        </form>
        <Notice
          ok={one(search, "ok")}
          err={one(search, "err")}
          detail={one(search, "detail")}
        />
        {affectedRule ? (
          <section
            aria-labelledby="touches"
            className="mb-8 rounded-lg border border-line p-4"
          >
            <h2 id="touches" className="text-lg font-semibold">
              Contenus qui citent « {affectedRule.label.fr ?? affectedRule.key}{" "}
              » ({affected.length})
            </h2>
            <p className="mt-1 text-muted">
              {one(search, "sent") ?? "0"} traduction(s) repassée(s) à « à
              revoir ».
            </p>
            <ul className="mt-2">
              {affected.map((a) => (
                <li key={a.itemId}>
                  <Link
                    href={`/admin/contents/${a.itemId}`}
                    className="inline-flex min-h-11 items-center underline underline-offset-4"
                  >
                    {KIND_LABELS[a.kind as keyof typeof KIND_LABELS] ?? a.kind}{" "}
                    « {a.slug} »
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <ul className="flex flex-col gap-10">
          {rules.map((rule) => (
            <li key={rule.id} id={rule.key} className="scroll-mt-4">
              <h2 className="text-xl font-semibold">
                {rule.label.fr ?? rule.key}
              </h2>
              <p className="text-sm text-muted">
                {rule.key}
                {rule.unit ? ` · ${rule.unit}` : ""}
              </p>
              <ol className="mt-3 flex flex-col divide-y divide-line border-y border-line">
                {rule.versions.map((v) => {
                  const validate = checkRuleAction({
                    action: "validate",
                    actorId: staff.id,
                    grants: staff.grants,
                    status: v.status,
                    country,
                    creatorId: v.createdBy,
                    hasValue: v.value !== null,
                  });
                  const retire = checkRuleAction({
                    action: "retire",
                    actorId: staff.id,
                    grants: staff.grants,
                    status: v.status,
                    country,
                    creatorId: v.createdBy,
                    hasValue: v.value !== null,
                  });
                  return (
                    <li key={v.id} className="flex flex-col gap-2 py-3">
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium">
                          {formatRuleValue(
                            parseRuleValue(v.value),
                            rule.unit,
                            "fr",
                            WORDS,
                          )}
                        </span>
                        <Status status={v.status} />
                        <span className="text-sm text-muted">
                          {v.validFrom
                            ? `du ${formatDate(v.validFrom)}`
                            : "en vigueur (date d'entrée non documentée)"}
                          {v.validTo
                            ? ` au ${formatDate(v.validTo)} (exclu)`
                            : ""}
                        </span>
                      </p>
                      <a
                        href={v.sourceUrl}
                        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
                        rel="noreferrer"
                      >
                        Source : {v.sourceRef}
                      </a>
                      <p className="text-sm text-muted">
                        Consultée le {formatDate(v.sourceConsultedAt)} ·{" "}
                        {v.createdBy
                          ? (people.get(v.createdBy) ?? "compte supprimé")
                          : v.author === "back-office"
                            ? "compte supprimé"
                            : `${v.author} (fichier de contenu)`}
                      </p>
                      {validate.ok || retire.ok ? (
                        <div className="flex flex-wrap gap-2">
                          {validate.ok ? (
                            <form action={ruleAction}>
                              <input
                                type="hidden"
                                name="versionId"
                                value={v.id}
                              />
                              <input
                                type="hidden"
                                name="country"
                                value={country}
                              />
                              <input
                                type="hidden"
                                name="action"
                                value="validate"
                              />
                              <button type="submit" className={secondary}>
                                Valider cette version
                              </button>
                            </form>
                          ) : null}
                          {retire.ok ? (
                            <form action={ruleAction}>
                              <input
                                type="hidden"
                                name="versionId"
                                value={v.id}
                              />
                              <input
                                type="hidden"
                                name="country"
                                value={country}
                              />
                              <input
                                type="hidden"
                                name="action"
                                value="retire"
                              />
                              <button type="submit" className={secondary}>
                                Retirer
                              </button>
                            </form>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              {mayWrite ? (
                <details className="mt-3">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium">
                    Programmer un changement
                  </summary>
                  <form
                    action={scheduleAction}
                    className="mt-3 grid gap-4 sm:grid-cols-2"
                  >
                    <input type="hidden" name="country" value={country} />
                    <input type="hidden" name="key" value={rule.key} />
                    <fieldset className="flex flex-col gap-2 sm:col-span-2">
                      <legend className={label}>Nouvelle valeur</legend>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        {(
                          [
                            [
                              "number",
                              `Nombre${rule.unit ? ` (${rule.unit})` : ""}`,
                            ],
                            ["none", "Aucune limite générale"],
                            ["prohibited", "Interdit"],
                            ["unknown", "À confirmer"],
                          ] as const
                        ).map(([value, text]) => (
                          <label
                            key={value}
                            className="flex min-h-11 items-center gap-2"
                          >
                            <input
                              type="radio"
                              name="kind"
                              value={value}
                              defaultChecked={value === "number"}
                              className="size-5"
                            />
                            {text}
                          </label>
                        ))}
                      </div>
                      <label className="flex flex-col gap-1">
                        <span>Nombre</span>
                        <input
                          name="number"
                          inputMode="decimal"
                          className={field}
                        />
                      </label>
                    </fieldset>
                    <label className="flex flex-col gap-1">
                      <span className={label}>Entrée en vigueur</span>
                      <input
                        type="date"
                        name="validFrom"
                        required
                        min={today}
                        className={field}
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className={label}>Source consultée le</span>
                      <input
                        type="date"
                        name="sourceConsultedAt"
                        required
                        max={today}
                        defaultValue={today}
                        className={field}
                      />
                    </label>
                    <label className="flex flex-col gap-1 sm:col-span-2">
                      <span className={label}>
                        Adresse de la source officielle (https)
                      </span>
                      <input
                        type="url"
                        name="sourceUrl"
                        required
                        pattern="https://.+"
                        className={field}
                      />
                    </label>
                    <label className="flex flex-col gap-1 sm:col-span-2">
                      <span className={label}>Référence du texte</span>
                      <input
                        name="sourceRef"
                        required
                        minLength={3}
                        maxLength={300}
                        className={field}
                      />
                    </label>
                    <div className="sm:col-span-2">
                      <button type="submit" className={primary}>
                        Programmer en brouillon
                      </button>
                    </div>
                  </form>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      </AdminMain>
    );
  });
}
