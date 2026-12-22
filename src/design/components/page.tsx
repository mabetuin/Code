import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

/** Main column shared by every page: one width, generous spacing. */
export function PageMain({
  children,
  lang,
}: {
  children: ReactNode;
  lang?: string;
}) {
  return (
    <main
      id="contenu"
      tabIndex={-1}
      lang={lang}
      className="mx-auto w-full max-w-3xl px-5 pt-8 pb-16 sm:pt-12"
    >
      {children}
    </main>
  );
}

/** Discreet way back up the hierarchy, above the page title. */
export function BackLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <p className="mb-4">
      <Link
        href={href}
        className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:underline"
      >
        ← {children}
      </Link>
    </p>
  );
}

export const primaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-5 text-lg font-semibold text-on-accent disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButton =
  "inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-medium hover:bg-surface";
