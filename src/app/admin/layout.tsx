import "../globals.css";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { THEME_COOKIE, parseTheme } from "@/design/theme";
import { currentStaff } from "@/domains/editorial/infra/staff-session";
import { getEnv } from "@/env";

export const metadata: Metadata = {
  title: { default: "Back-office", template: "%s · Back-office" },
  robots: { index: false, follow: false },
};

const NAV = [
  { href: "/admin", label: "À faire" },
  { href: "/admin/contents", label: "Contenus" },
  { href: "/admin/rules", label: "Règles" },
  { href: "/admin/translations", label: "Traductions" },
  { href: "/admin/reports", label: "Signalements" },
] as const;

/** Back-office in French only (CLAUDE.md), outside the public routes. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const session = await currentStaff();
  const staff = session.state === "staff" ? session : null;
  const isAdmin = staff?.grants.some((g) => g.role === "admin") ?? false;
  return (
    <html lang="fr" data-theme={theme === "system" ? undefined : theme}>
      <body className="flex min-h-dvh flex-col bg-bg font-sans text-fg antialiased">
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-bg focus:px-4 focus:py-3"
        >
          Aller au contenu
        </a>
        {getEnv().APP_ENV !== "production" ? (
          <p className="bg-warn-bg px-4 py-2 text-center text-sm font-medium text-warn-fg">
            Environnement de démonstration : rien n&apos;est servi en production
            sans validation et publication.
          </p>
        ) : null}
        <header className="border-b border-line">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2">
            <Link
              href="/admin"
              className="flex min-h-11 items-center font-semibold"
            >
              Back-office éditorial
            </Link>
            {staff ? <p className="text-sm text-muted">{staff.email}</p> : null}
          </div>
          {staff ? (
            <nav aria-label="Back-office" className="mx-auto max-w-5xl px-3">
              <ul className="flex flex-wrap">
                {[
                  ...NAV,
                  ...(isAdmin
                    ? [
                        { href: "/admin/staff", label: "Rôles" },
                        { href: "/admin/ads", label: "Publicité" },
                      ]
                    : []),
                ].map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-11 items-center px-2 underline-offset-4 hover:underline"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </header>
        <div className="flex flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}
