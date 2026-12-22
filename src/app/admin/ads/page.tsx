import { getDb } from "@/db/client";
import {
  BLOCKED_CATEGORIES,
  maxSlots,
} from "@/domains/publicite/domain/policy";
import { AD_REPORT_REASON_LABELS } from "@/domains/publicite/domain/reports";
import {
  listAdReports,
  listPlacements,
  loadSettings,
} from "@/domains/publicite/infra/ads-repository";
import { PILOT_COUNTRIES } from "@/domains/regles/domain/countries";
import { routing } from "@/i18n/routing";
import {
  deletePlacementAction,
  saveAdSettingsAction,
  savePlacementAction,
  toggleAdsAction,
} from "../ads-actions";
import { formatDateTime, localeLabel, scopeLabel } from "../_ui/labels";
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

export const metadata = { title: "Publicité" };

const PAGE_LABELS = {
  home: "Accueil (en bas de page)",
  travel: "Fiche voyageur",
  signs: "Recherche de panneaux",
} as const;
const AD_PAGES = Object.keys(PAGE_LABELS) as (keyof typeof PAGE_LABELS)[];

export default async function AdsPage({
  searchParams,
}: PageProps<"/admin/ads">) {
  const search = await searchParams;
  return withStaff(async (staff) => {
    if (!staff.grants.some((g) => g.role === "admin")) {
      return (
        <AdminMain title="Publicité">
          <Notice err="forbidden" />
        </AdminMain>
      );
    }
    const db = getDb();
    const [settings, placements, reports] = await Promise.all([
      loadSettings(db),
      listPlacements(db),
      listAdReports(db),
    ]);
    const ready =
      settings.provider !== "none" &&
      settings.adsenseClient &&
      settings.cmp !== "none" &&
      settings.cmpScriptUrl;
    return (
      <AdminMain
        title="Publicité"
        intro="Annonces Google non personnalisées, sur les pages d'information seulement, jamais pour un mineur déclaré, chargées après le consentement. Chaque réglage s'applique à la page suivante, sans nouvelle mise en ligne (F37)."
      >
        <Notice ok={one(search, "ok")} err={one(search, "err")} />

        <section
          aria-labelledby="etat"
          className="rounded-lg border border-line p-4"
        >
          <h2 id="etat" className="text-xl font-semibold">
            {settings.enabled ? "Publicité active" : "Publicité coupée"}
          </h2>
          <p className="mt-1 text-muted">
            {settings.enabled
              ? ready
                ? "Les emplacements activés peuvent afficher une annonce aux visiteurs qui l'acceptent."
                : "Active, mais rien ne s'affiche : il manque le fournisseur, l'identifiant ou la plateforme de consentement."
              : "Aucune annonce ni aucun script publicitaire n'est envoyé, sur aucune page."}
          </p>
          <form action={toggleAdsAction} className="mt-4">
            <input
              type="hidden"
              name="enabled"
              value={settings.enabled ? "false" : "true"}
            />
            <button type="submit" className={primary}>
              {settings.enabled
                ? "Couper toute la publicité"
                : "Activer la publicité"}
            </button>
          </form>
        </section>

        <section aria-labelledby="fournisseur" className="mt-10">
          <h2 id="fournisseur" className="text-xl font-semibold">
            Fournisseur et consentement
          </h2>
          <form
            action={saveAdSettingsAction}
            className="mt-4 grid gap-4 sm:grid-cols-2"
          >
            <label className="flex flex-col gap-1">
              <span className={label}>Fournisseur</span>
              <select
                name="provider"
                defaultValue={settings.provider}
                className={field}
              >
                <option value="none">Aucun</option>
                <option value="adsense">Google AdSense</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Identifiant d&apos;éditeur AdSense</span>
              <input
                name="adsenseClient"
                defaultValue={settings.adsenseClient ?? ""}
                placeholder="ca-pub-…"
                pattern="ca-pub-[0-9]{16}"
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Plateforme de consentement</span>
              <select name="cmp" defaultValue={settings.cmp} className={field}>
                <option value="none">Aucune</option>
                <option value="tcf">
                  Plateforme certifiée par Google (IAB TCF v2.2)
                </option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>
                Adresse du script de la plateforme (https)
              </span>
              <input
                type="url"
                name="cmpScriptUrl"
                defaultValue={settings.cmpScriptUrl ?? ""}
                pattern="https://.+"
                className={field}
              />
            </label>
            <fieldset className="sm:col-span-2">
              <legend className={label}>Catégories exclues</legend>
              <p className="mt-1 max-w-prose text-sm text-muted">
                Liste de référence du cahier des charges. Le blocage lui-même se
                règle dans le compte AdSense (« Contrôle de blocage ») : le site
                ne voit pas les annonces et ne peut pas les filtrer.
              </p>
              <div className="mt-2 flex flex-col">
                {BLOCKED_CATEGORIES.map((c) => (
                  <label
                    key={c.code}
                    className="flex min-h-11 items-center gap-3"
                  >
                    <input
                      type="checkbox"
                      name="blocked"
                      value={c.code}
                      defaultChecked={settings.blockedCategories.includes(
                        c.code,
                      )}
                      className="size-5"
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="sm:col-span-2">
              <button type="submit" className={secondary}>
                Enregistrer
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="emplacements" className="mt-10">
          <h2 id="emplacements" className="text-xl font-semibold">
            Emplacements
          </h2>
          <p className="mt-1 max-w-prose text-muted">
            Le réglage le plus précis l&apos;emporte : pays et langue, puis
            pays, puis langue, puis tous. Un emplacement désactivé pour un pays
            coupe la règle générale. Leçons, scènes, examens blancs,
            entraînement et compte n&apos;ont aucun emplacement.
          </p>
          {placements.length === 0 ? (
            <p className="mt-3">Aucun emplacement.</p>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-line border-y border-line">
              {placements.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"
                >
                  <span className="font-medium">
                    {PAGE_LABELS[p.pageType as keyof typeof PAGE_LABELS] ??
                      p.pageType}
                    , emplacement {p.slot}
                  </span>
                  <span className="text-sm text-muted">
                    {p.country ? scopeLabel(p.country) : "tous les pays"} ·{" "}
                    {p.locale ? localeLabel(p.locale) : "toutes les langues"} ·
                    bloc {p.adUnit ?? "—"} ·{" "}
                    {p.enabled ? "activé" : "désactivé"}
                  </span>
                  <form action={deletePlacementAction} className="ml-auto">
                    <input type="hidden" name="id" value={p.id} />
                    <button type="submit" className={secondary}>
                      Supprimer
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <form
            action={savePlacementAction}
            className="mt-4 grid gap-4 rounded-lg border border-line p-4 sm:grid-cols-3"
          >
            <label className="flex flex-col gap-1">
              <span className={label}>Page</span>
              <select name="pageType" className={field}>
                {AD_PAGES.map((p) => (
                  <option key={p} value={p}>
                    {PAGE_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Emplacement</span>
              <select name="slot" className={field}>
                {[1, 2].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Bloc d&apos;annonces AdSense</span>
              <input
                name="adUnit"
                inputMode="numeric"
                pattern="[0-9]{10}"
                placeholder="10 chiffres"
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Pays</span>
              <select name="country" defaultValue="" className={field}>
                <option value="">Tous</option>
                {PILOT_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {scopeLabel(c)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Langue</span>
              <select name="locale" defaultValue="" className={field}>
                <option value="">Toutes</option>
                {routing.locales.map((l) => (
                  <option key={l} value={l}>
                    {localeLabel(l)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-h-11 items-center gap-3 self-end">
              <input
                type="checkbox"
                name="enabled"
                defaultChecked
                className="size-5"
              />
              Activé
            </label>
            <div className="sm:col-span-3">
              <button type="submit" className={secondary}>
                Enregistrer l&apos;emplacement
              </button>
              <p className="mt-2 text-sm text-muted">
                Accueil : {maxSlots("home")} emplacement ; fiche voyageur et
                panneaux : {maxSlots("travel")} au plus.
              </p>
            </div>
          </form>
        </section>

        <section aria-labelledby="signalements" className="mt-10">
          <h2 id="signalements" className="text-xl font-semibold">
            Annonces signalées
          </h2>
          {reports.length === 0 ? (
            <p className="mt-2">Aucun signalement.</p>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-line border-y border-line">
              {reports.map((r) => (
                <li key={r.id} className="py-3">
                  <p className="font-medium">
                    {AD_REPORT_REASON_LABELS[r.reason]} · {r.pagePath},
                    emplacement {r.slot}
                  </p>
                  <p className="text-sm text-muted">
                    {formatDateTime(r.createdAt)}
                  </p>
                  {r.message ? <p className="mt-1">{r.message}</p> : null}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 max-w-prose text-sm text-muted">
            Le site ne sait pas quelle annonce était affichée : retrouvez-la
            dans le centre de validation des annonces d&apos;AdSense pour la
            bloquer.
          </p>
        </section>
      </AdminMain>
    );
  });
}
