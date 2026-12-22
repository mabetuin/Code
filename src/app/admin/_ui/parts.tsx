import Link from "next/link";
import type { ReactNode } from "react";
import { STATUS_LABELS } from "@/domains/editorial/domain/workflow";
import type { Staff } from "@/domains/editorial/infra/staff-session";
import { currentStaff } from "@/domains/editorial/infra/staff-session";
import { NOTICES } from "./labels";
import { primary, secondary } from "./styles";

export { field, label, primary, secondary } from "./styles";

export function AdminMain({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main
      id="contenu"
      tabIndex={-1}
      className="mx-auto w-full max-w-5xl px-5 pt-8 pb-16"
    >
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {intro ? (
        <div className="mt-2 max-w-prose text-muted">{intro}</div>
      ) : null}
      <div className="mt-8">{children}</div>
    </main>
  );
}

/** Result of the last action, read from ?ok= or ?err=. */
export function Notice({
  ok,
  err,
  detail,
}: {
  ok?: string;
  err?: string;
  detail?: string;
}) {
  const message = ok
    ? NOTICES[`ok.${ok}`]
    : err
      ? (NOTICES[`err.${err}`] ?? NOTICES["err.invalid"])
      : null;
  if (!message) return null;
  return (
    <p
      role={err ? "alert" : "status"}
      className={
        err
          ? "mb-6 rounded-lg bg-warn-bg px-4 py-3 font-medium text-warn-fg"
          : "mb-6 rounded-lg border border-accent px-4 py-3 font-medium"
      }
    >
      {message}
      {detail ? ` ${detail}` : null}
    </p>
  );
}

export function Status({ status }: { status: keyof typeof STATUS_LABELS }) {
  return (
    <span className="inline-block rounded-md border border-line px-2 py-0.5 text-sm whitespace-nowrap">
      {STATUS_LABELS[status]}
    </span>
  );
}

type Search = Record<string, string | string[] | undefined>;
export const one = (s: Search, key: string): string | undefined => {
  const v = s[key];
  return typeof v === "string" ? v : undefined;
};

/** Renders the page for staff only; otherwise explains how to get in. */
export async function withStaff(
  render: (staff: Staff) => Promise<ReactNode> | ReactNode,
) {
  const session = await currentStaff();
  if (session.state === "anonymous") {
    return (
      <AdminMain
        title="Back-office éditorial"
        intro="Connectez-vous avec votre compte, puis revenez sur cette page. Les rôles sont attribués par un administrateur."
      >
        <Link href="/fr/account" className={primary}>
          Se connecter
        </Link>
      </AdminMain>
    );
  }
  if (session.state === "no_role") {
    return (
      <AdminMain
        title="Aucun rôle éditorial"
        intro={`Le compte ${session.email ?? "connecté"} n'a aucun rôle. Demandez à un administrateur de vous en attribuer un.`}
      >
        <Link href="/fr" className={secondary}>
          Retour au site
        </Link>
      </AdminMain>
    );
  }
  return render(session);
}
