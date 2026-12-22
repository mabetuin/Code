import Link from "next/link";
import { getDb } from "@/db/client";
import { ROLE_LABELS, can } from "@/domains/editorial/domain/roles";
import { contentActionsFor } from "@/domains/editorial/domain/workflow";
import { listItemStates } from "@/domains/editorial/infra/contents-workflow";
import { listReports } from "@/domains/editorial/infra/reports-repository";
import { listRulesOf } from "@/domains/editorial/infra/rules-workflow";
import type { Staff } from "@/domains/editorial/infra/staff-session";
import { KIND_LABELS, localeLabel, scopeLabel } from "./_ui/labels";
import { AdminMain, Notice, one, withStaff } from "./_ui/parts";

export const metadata = { title: "À faire" };

type Task = { href: string; text: string };

async function tasksFor(staff: Staff) {
  const db = getDb();
  const states = await listItemStates(db);
  const toApprove: Task[] = [];
  const toPublish: Task[] = [];
  const toTranslate: Task[] = [];
  for (const state of states) {
    const title = `${KIND_LABELS[state.item.kind]} « ${state.item.slug} » (${scopeLabel(state.scope)})`;
    for (const l of state.locales) {
      const actions = contentActionsFor({
        actorId: staff.id,
        grants: staff.grants,
        ...l.context,
      });
      const task = {
        href: `/admin/contents/${state.item.id}`,
        text: `${title}, ${localeLabel(l.version.locale)}`,
      };
      if (actions.includes("approve")) toApprove.push(task);
      if (actions.includes("publish")) toPublish.push(task);
      if (
        !l.context.isSource &&
        (l.context.stale || l.context.status === "to_review") &&
        can(staff.grants, "translator", { locale: l.version.locale })
      ) {
        toTranslate.push({
          ...task,
          href: `${task.href}/edit?locale=${l.version.locale}`,
        });
      }
    }
  }
  const rules: Task[] = [];
  const countries = staff.grants
    .filter((g) => g.role === "expert" && g.country !== "eu")
    .map((g) => g.country as string);
  for (const country of countries) {
    for (const rule of await listRulesOf(db, country)) {
      for (const v of rule.versions) {
        if (
          v.status === "draft" &&
          v.value !== null &&
          v.createdBy !== staff.id
        ) {
          rules.push({
            href: `/admin/rules?country=${country}#${rule.key}`,
            text: `${scopeLabel(country)} : ${rule.label.fr ?? rule.key}${v.validFrom ? `, à partir du ${v.validFrom}` : ""}`,
          });
        }
      }
    }
  }
  const reports = (await listReports(db, staff.grants))
    .filter((r) => r.status === "received" || r.status === "in_progress")
    .map((r) => ({
      href: `/admin/reports/${r.id}`,
      text: `${r.pagePath} : ${r.message.slice(0, 80)}`,
    }));
  return [
    { title: "Contenus à valider", tasks: toApprove },
    { title: "Contenus à publier", tasks: toPublish },
    { title: "Traductions à mettre à jour", tasks: toTranslate },
    { title: "Règles à valider", tasks: rules },
    { title: "Signalements ouverts", tasks: reports },
  ];
}

const SHOWN = 15;

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  const search = await searchParams;
  return withStaff(async (staff) => {
    const groups = (await tasksFor(staff)).filter((g) => g.tasks.length > 0);
    const roles = staff.grants
      .map(
        (g) =>
          `${ROLE_LABELS[g.role]}${g.country ? ` (${scopeLabel(g.country)})` : ""}${g.locale ? ` (${localeLabel(g.locale)})` : ""}`,
      )
      .join(", ");
    return (
      <AdminMain title="À faire" intro={`Vos rôles : ${roles}.`}>
        <Notice err={one(search, "err")} />
        {groups.length === 0 ? (
          <p>Rien ne vous attend pour l&apos;instant.</p>
        ) : (
          <div className="flex flex-col gap-10">
            {groups.map((group, i) => (
              <section key={group.title} aria-labelledby={`groupe-${i}`}>
                <h2 id={`groupe-${i}`} className="text-xl font-semibold">
                  {group.title}{" "}
                  <span className="font-normal text-muted">
                    ({group.tasks.length})
                  </span>
                </h2>
                <ul className="mt-3 flex flex-col">
                  {group.tasks.slice(0, SHOWN).map((task) => (
                    <li key={task.href + task.text}>
                      <Link
                        href={task.href}
                        className="inline-flex min-h-11 items-center underline underline-offset-4"
                      >
                        {task.text}
                      </Link>
                    </li>
                  ))}
                </ul>
                {group.tasks.length > SHOWN ? (
                  <p className="mt-2 text-sm text-muted">
                    Et {group.tasks.length - SHOWN} autres : voir la liste des
                    contenus ou des règles.
                  </p>
                ) : null}
              </section>
            ))}
          </div>
        )}
      </AdminMain>
    );
  });
}
