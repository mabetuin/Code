import { getDb } from "@/db/client";
import { ROLE_LABELS, STAFF_ROLES } from "@/domains/editorial/domain/roles";
import { listStaff } from "@/domains/editorial/infra/staff-repository";
import { routing } from "@/i18n/routing";
import { grantAction, revokeAction } from "../actions";
import { SCOPE_OPTIONS, localeLabel, scopeLabel } from "../_ui/labels";
import {
  AdminMain,
  Notice,
  field,
  label,
  one,
  primary,
  secondary,
  withStaff,
} from "../_ui/parts";

export const metadata = { title: "Rôles" };

export default async function StaffPage({
  searchParams,
}: PageProps<"/admin/staff">) {
  const search = await searchParams;
  return withStaff(async (staff) => {
    if (!staff.grants.some((g) => g.role === "admin")) {
      return (
        <AdminMain title="Rôles">
          <Notice err="forbidden" />
        </AdminMain>
      );
    }
    const members = await listStaff(getDb());
    return (
      <AdminMain
        title="Rôles"
        intro="Rédaction et expertise : par pays ou pour le tronc commun. Traduction et relecture : par langue. La personne crée d'abord un compte ordinaire sur le site."
      >
        <Notice ok={one(search, "ok")} err={one(search, "err")} />
        <form
          action={grantAction}
          className="grid gap-4 rounded-lg border border-line p-4 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className={label}>Adresse du compte</span>
            <input
              type="email"
              name="email"
              required
              autoComplete="off"
              className={field}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Rôle</span>
            <select name="role" className={field}>
              {STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Pays (rédaction, expertise)</span>
            <select name="country" defaultValue="" className={field}>
              <option value="">Aucun</option>
              {SCOPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Langue (traduction, relecture)</span>
            <select name="locale" defaultValue="" className={field}>
              <option value="">Aucune</option>
              {routing.locales.map((l) => (
                <option key={l} value={l}>
                  {localeLabel(l)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button type="submit" className={primary}>
              Attribuer le rôle
            </button>
          </div>
        </form>
        <ul className="mt-10 flex flex-col divide-y divide-line border-y border-line">
          {members.map((m) => (
            <li key={m.userId} className="py-3">
              <p className="font-medium break-all">
                {m.email ?? "compte sans adresse"}
              </p>
              <ul className="mt-2 flex flex-col gap-2">
                {m.grants.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center gap-3">
                    <span>
                      {ROLE_LABELS[g.role]}
                      {g.country ? ` · ${scopeLabel(g.country)}` : ""}
                      {g.locale ? ` · ${localeLabel(g.locale)}` : ""}
                    </span>
                    <form action={revokeAction}>
                      <input type="hidden" name="roleId" value={g.id} />
                      <button type="submit" className={secondary}>
                        Retirer
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </AdminMain>
    );
  });
}
