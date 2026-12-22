import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageMain } from "@/design/components/page";
import { getDb } from "@/db/client";
import { accountSummary } from "@/domains/comptes/infra/accounts-repository";
import { currentUser } from "@/domains/comptes/infra/http";
import { AccountPanel } from "@/domains/comptes/ui/account-panel";
import { SignIn } from "@/domains/comptes/ui/sign-in";
import { SignedInMarker } from "@/domains/comptes/ui/signed-in-marker";
import { grantsOf } from "@/domains/editorial/infra/staff-repository";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** F12 to F15. Learning never needs an account: it only keeps progress across devices. */
export default async function AccountPage({
  params,
  searchParams,
}: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("account");
  const user = await currentUser();
  const deleted = (await searchParams).deleted === "1";

  return (
    <PageMain>
      <SignedInMarker signedIn={user !== null} />
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      {deleted && !user && (
        <p role="status" className="mt-4 rounded-xl bg-surface p-4">
          {t("deleted")}
        </p>
      )}
      {user ? (
        <div className="mt-8">
          {(await grantsOf(getDb(), user.id)).length > 0 ? (
            <p className="mb-8">
              {/* next/link: the back-office lives outside the language routes. */}
              <NextLink
                href="/admin"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                {t("backOffice")}
              </NextLink>
            </p>
          ) : null}
          <AccountPanel
            account={await accountSummary(getDb(), user)}
            locale={locale}
          />
        </div>
      ) : (
        <>
          <p className="mt-3 text-lg text-muted">{t("lead")}</p>
          <div className="mt-8">
            <SignIn locale={locale} />
          </div>
          <p className="mt-10 text-sm text-muted">{t("collected")}</p>
        </>
      )}
    </PageMain>
  );
}
