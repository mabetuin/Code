import "../globals.css";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoBanner } from "@/design/components/demo-banner";
import { SiteFooter } from "@/design/components/site-footer";
import { SiteHeader } from "@/design/components/site-header";
import { StrictCsp } from "@/design/components/strict-csp";
import { THEME_COOKIE, parseTheme } from "@/design/theme";
import { getEnv, isProductionBuild } from "@/env";
import { routing } from "@/i18n/routing";
import { ServiceWorker } from "@/offline/service-worker";

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  const indexable = getEnv().APP_ENV === "production";
  return {
    metadataBase: new URL(getEnv().APP_URL),
    title: { default: t("siteName"), template: `%s · ${t("siteName")}` },
    description: t("description"),
    robots: indexable ? undefined : { index: false, follow: false },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html lang={locale} data-theme={theme === "system" ? undefined : theme}>
      <body className="flex min-h-dvh flex-col bg-bg font-sans text-fg antialiased">
        <StrictCsp />
        <NextIntlClientProvider>
          <DemoBanner />
          <SiteHeader locale={locale} />
          <div className="flex flex-1 flex-col">{children}</div>
          <SiteFooter theme={theme} />
          <ServiceWorker enabled={isProductionBuild} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
