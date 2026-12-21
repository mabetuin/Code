import type { Locale } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import { secondaryButton } from "@/design/components/page";
import { PILOT_COUNTRIES, countryName } from "../domain/countries";

const select =
  "mt-1 block min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-fg";

/** Plain GET form: works without JavaScript. */
export async function CompareForm({
  locale,
  a,
  b,
}: {
  locale: Locale;
  a?: string;
  b?: string;
}) {
  const t = await getTranslations({ locale, namespace: "compare" });
  const options = PILOT_COUNTRIES.map((code) => ({
    code,
    name: countryName(code, locale),
  }));
  return (
    <form
      method="get"
      action={`/${locale}/compare`}
      className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <label className="block">
        <span className="font-medium">{t("from")}</span>
        <select name="a" defaultValue={a ?? ""} required className={select}>
          <option value="" disabled>
            —
          </option>
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="font-medium">{t("to")}</span>
        <select name="b" defaultValue={b ?? ""} required className={select}>
          <option value="" disabled>
            —
          </option>
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className={secondaryButton}>
        {t("submit")}
      </button>
    </form>
  );
}
