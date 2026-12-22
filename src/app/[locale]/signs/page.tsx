import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackLink, PageMain, secondaryButton } from "@/design/components/page";
import { getDb } from "@/db/client";
import {
  SIGN_COLOURS,
  SIGN_SHAPES,
  searchSigns,
} from "@/domains/contenus/domain/sign-search";
import { listSigns } from "@/domains/contenus/infra/contents-repository";
import {
  PILOT_COUNTRIES,
  countryName,
  isCountryCode,
} from "@/domains/regles/domain/countries";
import { getEnv } from "@/env";
import { alternatesFor } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { PageAd } from "@/domains/publicite/ui/page-ads";

type Props = PageProps<"/[locale]/signs">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "signs" });
  return { title: t("title"), alternates: alternatesFor(locale, "/signs") };
}

function pick<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | undefined {
  return typeof value === "string" &&
    (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-line bg-bg px-3 text-base text-fg";

/** F09: search a sign by shape, colour, word or country. Plain GET form. */
export default async function SignsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("signs");
  const tm = await getTranslations("notFound");
  const sp = await searchParams;
  const filters = {
    shape: pick(sp.shape, SIGN_SHAPES),
    colour: pick(sp.colour, SIGN_COLOURS),
    country:
      typeof sp.country === "string" && isCountryCode(sp.country)
        ? sp.country
        : undefined,
    query: typeof sp.q === "string" ? sp.q.slice(0, 80) : undefined,
  };
  const all = await listSigns(getDb(), locale, getEnv().APP_ENV);
  const results = searchSigns(all, filters);
  const filtered = Object.values(filters).some(Boolean);

  return (
    <PageMain>
      <BackLink href="/">{tm("home")}</BackLink>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-3 text-lg text-muted">{t("lead")}</p>

      <form
        method="get"
        action={`/${locale}/signs`}
        role="search"
        className="mt-8 grid gap-4 sm:grid-cols-2"
      >
        <label className="block sm:col-span-2">
          <span className="font-medium">{t("query")}</span>
          <input
            type="search"
            name="q"
            defaultValue={filters.query ?? ""}
            className={field}
          />
        </label>
        <label className="block">
          <span className="font-medium">{t("shape")}</span>
          <select
            name="shape"
            defaultValue={filters.shape ?? ""}
            className={field}
          >
            <option value="">{t("any")}</option>
            {SIGN_SHAPES.map((s) => (
              <option key={s} value={s}>
                {t(`shapes.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-medium">{t("colour")}</span>
          <select
            name="colour"
            defaultValue={filters.colour ?? ""}
            className={field}
          >
            <option value="">{t("any")}</option>
            {SIGN_COLOURS.map((c) => (
              <option key={c} value={c}>
                {t(`colours.${c}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-medium">{t("country")}</span>
          <select
            name="country"
            defaultValue={filters.country ?? ""}
            className={field}
          >
            <option value="">{t("any")}</option>
            {PILOT_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {countryName(c, locale)}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-end gap-3">
          <button type="submit" className={secondaryButton}>
            {t("submit")}
          </button>
          {filtered && (
            <Link
              href="/signs"
              className="inline-flex min-h-11 items-center text-muted underline underline-offset-4"
            >
              {t("reset")}
            </Link>
          )}
        </div>
      </form>

      <p className="mt-8 font-medium" role="status">
        {t("results", { count: results.length })}
      </p>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {results.map((sign) => (
          <li key={sign.slug} className="flex gap-4 py-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, no optimisation needed */}
            <img
              src={sign.image}
              alt=""
              width={64}
              height={64}
              className="size-16 shrink-0"
            />
            <div lang={sign.locale}>
              <h2 className="text-lg font-semibold">{sign.body.name}</h2>
              <p className="text-pretty">{sign.body.meaning}</p>
              <p className="mt-2 text-sm text-muted" lang={locale}>
                {t("officialCodes")}{" "}
                {sign.countries.length > 0
                  ? sign.countries
                      .map(
                        (c) =>
                          `${isCountryCode(c.code) ? countryName(c.code, locale) : c.code} ${c.officialCode}`,
                      )
                      .join(" · ")
                  : t("noCountry")}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <PageAd
        pageType="signs"
        slot={1}
        country={filters.country ?? null}
        locale={locale}
        pagePath={`/${locale}/signs`}
      />
    </PageMain>
  );
}
