import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { canWrite } from "@/domains/editorial/domain/workflow";
import {
  editableTexts,
  itemState,
} from "@/domains/editorial/infra/contents-workflow";
import { routing } from "@/i18n/routing";
import { saveTextsAction } from "../../../actions";
import { KIND_LABELS, fieldLabel, localeLabel } from "../../../_ui/labels";
import {
  AdminMain,
  Notice,
  field,
  one,
  primary,
  secondary,
  withStaff,
} from "../../../_ui/parts";

export const metadata = { title: "Modifier un contenu" };

export default async function EditPage({
  params,
  searchParams,
}: PageProps<"/admin/contents/[id]/edit">) {
  const { id } = await params;
  const search = await searchParams;
  const locale = z.enum(routing.locales).safeParse(one(search, "locale"));
  if (!z.uuid().safeParse(id).success || !locale.success) notFound();
  return withStaff(async (staff) => {
    const state = await itemState(getDb(), id);
    if (!state?.source) notFound();
    const { item } = state;
    const isSource = locale.data === item.sourceLocale;
    const back = `/admin/contents/${item.id}`;
    if (
      !canWrite(staff.grants, {
        isSource,
        scope: state.scope,
        locale: locale.data,
      })
    ) {
      return (
        <AdminMain title="Modification impossible">
          <Notice err="forbidden" />
          <Link href={back} className={secondary}>
            Retour au contenu
          </Link>
        </AdminMain>
      );
    }
    const texts = editableTexts(state, locale.data);
    return (
      <AdminMain
        title={`${KIND_LABELS[item.kind]} « ${item.slug} » : ${localeLabel(locale.data).toLowerCase()}`}
        intro={
          isSource
            ? "Texte source. L'enregistrement crée un nouveau brouillon ; les traductions faites avant deviennent périmées."
            : `Traduction depuis le ${localeLabel(item.sourceLocale).toLowerCase()}. Gardez chaque {{rule:…}} tel quel : la valeur de la règle s'affiche à sa place.`
        }
      >
        <Notice err={one(search, "err")} />
        <form action={saveTextsAction} className="flex flex-col gap-6">
          <input type="hidden" name="itemId" value={item.id} />
          <input type="hidden" name="locale" value={locale.data} />
          {texts.map((t) => {
            const long = t.source.length > 80;
            const fieldId = `t-${t.path.replace(/\./g, "-")}`;
            return (
              <div key={t.path} className="flex flex-col gap-1">
                <label htmlFor={fieldId} className="font-medium">
                  {fieldLabel(t.path)}
                </label>
                {!isSource ? (
                  <p
                    id={`${fieldId}-source`}
                    lang={item.sourceLocale}
                    className="text-muted"
                  >
                    {t.source}
                  </p>
                ) : null}
                {long ? (
                  <textarea
                    id={fieldId}
                    name={`text:${t.path}`}
                    defaultValue={t.text}
                    required
                    rows={Math.min(8, Math.ceil(t.source.length / 70) + 1)}
                    lang={locale.data}
                    aria-describedby={
                      !isSource ? `${fieldId}-source` : undefined
                    }
                    className={field}
                  />
                ) : (
                  <input
                    id={fieldId}
                    name={`text:${t.path}`}
                    defaultValue={t.text}
                    required
                    lang={locale.data}
                    aria-describedby={
                      !isSource ? `${fieldId}-source` : undefined
                    }
                    className={field}
                  />
                )}
              </div>
            );
          })}
          <div className="flex flex-wrap gap-3">
            <button type="submit" className={primary}>
              Enregistrer un brouillon
            </button>
            <Link href={back} className={secondary}>
              Annuler
            </Link>
          </div>
        </form>
      </AdminMain>
    );
  });
}
