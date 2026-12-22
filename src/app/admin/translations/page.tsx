import { routing } from "@/i18n/routing";
import { SCOPE_OPTIONS, localeLabel } from "../_ui/labels";
import { AdminMain, field, label, secondary, withStaff } from "../_ui/parts";
import { ImportForm } from "./import-form";

export const metadata = { title: "Traductions" };

function LocaleSelect({
  name,
  text,
  defaultValue,
}: {
  name: string;
  text: string;
  defaultValue: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className={label}>{text}</span>
      <select name={name} defaultValue={defaultValue} className={field}>
        {routing.locales.map((l) => (
          <option key={l} value={l}>
            {localeLabel(l)}
          </option>
        ))}
      </select>
    </label>
  );
}

export default async function TranslationsPage() {
  return withStaff(() => (
    <AdminMain
      title="Traductions"
      intro="Échange avec un outil de traduction au format XLIFF 2.0. Chaque fichier garde l'empreinte du texte source exporté : une traduction importée d'un texte qui a changé depuis est marquée périmée (F23)."
    >
      <section aria-labelledby="importer">
        <h2 id="importer" className="text-xl font-semibold">
          Importer des traductions
        </h2>
        <p className="mt-1 max-w-prose text-muted">
          Chaque contenu du fichier devient un nouveau brouillon dans la langue
          cible, à faire relire. Un contenu incomplet ou qui change les règles
          citées est refusé, les autres sont importés.
        </p>
        <ImportForm />
      </section>
      <section aria-labelledby="exporter" className="mt-12">
        <h2 id="exporter" className="text-xl font-semibold">
          Exporter pour traduction
        </h2>
        <form
          method="get"
          action="/admin/translations/export"
          className="mt-4 flex flex-wrap items-end gap-4"
        >
          <label className="flex flex-col gap-1">
            <span className={label}>Pays</span>
            <select name="scope" defaultValue="fr" className={field}>
              {SCOPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <LocaleSelect name="srcLang" text="Langue source" defaultValue="fr" />
          <LocaleSelect name="trgLang" text="Langue cible" defaultValue="de" />
          <button type="submit" className={secondary}>
            Télécharger le fichier XLIFF
          </button>
        </form>
      </section>
    </AdminMain>
  ));
}
