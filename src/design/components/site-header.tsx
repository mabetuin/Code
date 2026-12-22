import { getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/design/components/locale-switcher";
import { languageEndonym } from "@/i18n/language-names";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

export async function SiteHeader({ locale }: { locale: Locale }) {
  const t = await getTranslations();
  const options = routing.locales.map((l) => ({
    locale: l,
    name: languageEndonym(l),
  }));

  return (
    <>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-bg focus:px-4 focus:py-3"
      >
        {t("a11y.skipToContent")}
      </a>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-2">
          <Link href="/" className="flex min-h-11 items-center font-semibold">
            {t("meta.siteName")}
          </Link>
          <div className="flex items-center gap-1">
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center px-2 whitespace-nowrap underline-offset-4 hover:underline"
            >
              {t("header.account")}
            </Link>
            <LocaleSwitcher
              current={locale}
              label={t("header.language")}
              options={options}
            />
          </div>
        </div>
      </header>
    </>
  );
}
