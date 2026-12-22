"use client";

import { useTranslations } from "next-intl";
import {
  AGE_BANDS,
  RESIDENCE_COUNTRIES,
  consentAgeFor,
  type AgeBand,
  type ConsentAgeRow,
} from "../domain/age";

export type ProfileValue = { residenceCountry: string; ageBand: AgeBand | "" };

/**
 * The only data asked besides the e-mail address or the passkey (F12): the
 * country of residence and an age band, which decides parental consent (F13).
 */
export function ProfileFields({
  value,
  onChange,
  consentAges,
  locale,
}: {
  value: ProfileValue;
  onChange: (value: ProfileValue) => void;
  consentAges: readonly ConsentAgeRow[];
  locale: string;
}) {
  const t = useTranslations("account");
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const countries = RESIDENCE_COUNTRIES.map((code) => ({
    code,
    name: names.of(code.toUpperCase()) ?? code,
  })).sort((a, b) => a.name.localeCompare(b.name, locale));
  const { age, sourced } = consentAgeFor(value.residenceCountry, consentAges);

  const label = (band: AgeBand) => {
    switch (band) {
      case "under_consent_age":
        return t("bandUnder", { age });
      case "minor_over_consent_age":
        return t("bandMinor", { age });
      case "adult":
        return t("bandAdult");
      case "unknown":
        return t("bandUnknown");
    }
  };
  const bands = AGE_BANDS.filter(
    (b) => b !== "minor_over_consent_age" || age < 18,
  );

  return (
    <>
      <p>
        <label htmlFor="residence" className="block font-medium">
          {t("residence")}
        </label>
        <select
          id="residence"
          required
          value={value.residenceCountry}
          onChange={(e) =>
            onChange({ ...value, residenceCountry: e.target.value })
          }
          className="mt-2 min-h-12 w-full rounded-lg border border-line bg-bg px-3 text-lg"
        >
          <option value="" disabled>
            {t("residenceChoose")}
          </option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </p>
      <fieldset className="mt-6">
        <legend className="font-medium">{t("ageBand")}</legend>
        <p className="mt-1 text-sm text-muted">
          {value.residenceCountry
            ? sourced
              ? t("ageWhy", { age })
              : t("ageWhyDefault", { age })
            : t("ageWhyNoCountry")}
        </p>
        <ul className="mt-2">
          {bands.map((band) => (
            <li key={band}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="age-band"
                  required
                  value={band}
                  checked={value.ageBand === band}
                  disabled={!value.residenceCountry}
                  onChange={() => onChange({ ...value, ageBand: band })}
                  className="size-5 shrink-0 accent-[var(--accent)]"
                />
                <span>{label(band)}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </>
  );
}
