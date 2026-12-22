"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import type { z } from "zod";
import { useFormatter, useTranslations } from "next-intl";
import type { accountResponse } from "@/api/contract";
import { primaryButton, secondaryButton } from "@/design/components/page";
import { useRouter } from "@/i18n/navigation";
import { createPasskey, errorOf, passkeysSupported, send } from "./api";
import { ErrorText } from "./messages";
import { markSignedIn, syncEverything } from "./sync";

type Account = z.infer<typeof accountResponse>;
const noop = () => () => {};

/** F12 to F15, signed in: profile, parental consent, passkeys, export, deletion. */
export function AccountPanel({
  account,
  locale,
}: {
  account: Account;
  locale: string;
}) {
  const t = useTranslations("account");
  const format = useFormatter();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [parentEmail, setParentEmail] = useState("");
  const [consentSent, setConsentSent] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const passkeys = useSyncExternalStore(noop, passkeysSupported, () => false);
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "long" });
  const country =
    new Intl.DisplayNames([locale], { type: "region" }).of(
      account.residenceCountry.toUpperCase(),
    ) ?? account.residenceCountry;
  const band = {
    under_consent_age: t("bandUnder", { age: account.consentAge }),
    minor_over_consent_age: t("bandMinor", { age: account.consentAge }),
    adult: t("bandAdult"),
    unknown: t("bandUnknown"),
  }[account.ageBand];

  async function run(action: () => Promise<boolean>) {
    setBusy(true);
    setError(null);
    const ok = await action();
    setBusy(false);
    if (ok) router.refresh();
  }

  async function askParent(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      const r = await send("/api/v1/account/parental-consent", "POST", {
        parentEmail,
        locale,
      });
      if (r?.status === 202) {
        setConsentSent(true);
        return true;
      }
      setError(await errorOf(r));
      return false;
    });
  }

  const addPasskey = () =>
    run(async () => {
      const r = await createPasskey({ locale });
      if (!r.ok) setError(r.error);
      return r.ok;
    });

  const removePasskey = (id: string) =>
    run(async () => {
      const r = await send(`/api/v1/account/passkeys/${id}`, "DELETE");
      if (r?.status === 204) return true;
      setError(await errorOf(r));
      return false;
    });

  const signOut = () =>
    run(async () => {
      const r = await send("/api/v1/auth/logout", "POST");
      if (!r) {
        setError("offline");
        return false;
      }
      markSignedIn(false);
      return true;
    });

  const deleteAccount = () =>
    run(async () => {
      const r = await send("/api/v1/account", "DELETE", { confirm: true });
      if (r?.status !== 204) {
        setError(await errorOf(r));
        return false;
      }
      markSignedIn(false);
      router.replace("/account?deleted=1");
      return false;
    });

  return (
    <div>
      <dl className="divide-y divide-line border-y border-line">
        {[
          [t("email"), account.email ?? t("noEmail")],
          [t("residence"), country],
          [t("ageBand"), band],
          [t("createdAt"), date(account.createdAt)],
        ].map(([term, value]) => (
          <div
            key={term}
            className="flex flex-wrap justify-between gap-x-4 px-2 py-3"
          >
            <dt className="text-muted">{term}</dt>
            <dd className="font-medium break-all">{value}</dd>
          </div>
        ))}
      </dl>

      {account.parentalConsent === "pending" && (
        <section
          aria-labelledby="consent"
          className="mt-10 rounded-xl bg-surface p-5"
        >
          <h2 id="consent" className="text-xl font-semibold">
            {t("consentTitle")}
          </h2>
          <p className="mt-2">
            {t("consentLead", { age: account.consentAge })}
          </p>
          {consentSent || account.consentRequestedAt ? (
            <p role="status" className="mt-3 font-medium">
              {account.consentRequestedAt && !consentSent
                ? t("consentSentOn", { date: date(account.consentRequestedAt) })
                : t("consentSent")}
            </p>
          ) : null}
          <form onSubmit={askParent} className="mt-4">
            <label htmlFor="parent-email" className="block font-medium">
              {t("parentEmail")}
            </label>
            <input
              id="parent-email"
              type="email"
              required
              autoComplete="off"
              value={parentEmail}
              onChange={(e) => setParentEmail(e.target.value)}
              className="mt-2 min-h-12 w-full rounded-lg border border-line bg-bg px-3 text-lg"
            />
            <p className="mt-4">
              <button type="submit" className={primaryButton} disabled={busy}>
                {consentSent || account.consentRequestedAt
                  ? t("consentResend")
                  : t("consentSend")}
              </button>
            </p>
          </form>
        </section>
      )}
      {account.parentalConsent === "granted" && (
        <p className="mt-6 text-muted">{t("consentGranted")}</p>
      )}

      <ErrorText code={error} />

      <section aria-labelledby="keys" className="mt-10">
        <h2 id="keys" className="text-xl font-semibold">
          {t("passkeysTitle")}
        </h2>
        {account.passkeys.length === 0 ? (
          <p className="mt-2 text-muted">{t("passkeysNone")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {account.passkeys.map((k) => (
              <li
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-x-4 px-2 py-2"
              >
                <span>
                  {t("passkeyAdded", { date: date(k.createdAt) })}
                  {k.lastUsedAt && (
                    <span className="block text-sm text-muted">
                      {t("passkeyUsed", { date: date(k.lastUsedAt) })}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  className="inline-flex min-h-11 min-w-11 items-center px-2 underline underline-offset-4"
                  disabled={busy}
                  onClick={() => removePasskey(k.id)}
                >
                  {t("passkeyRemove")}
                  <span className="sr-only">
                    {" "}
                    – {t("passkeyAdded", { date: date(k.createdAt) })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {passkeys && (
          <p className="mt-4">
            <button
              type="button"
              className={secondaryButton}
              disabled={busy}
              onClick={addPasskey}
            >
              {t("passkeyAdd")}
            </button>
          </p>
        )}
      </section>

      <section aria-labelledby="data" className="mt-10">
        <h2 id="data" className="text-xl font-semibold">
          {t("dataTitle")}
        </h2>
        <p className="mt-2 text-muted">{t("dataLead")}</p>
        <p className="mt-4 flex flex-wrap gap-3">
          <a href="/api/v1/account/export" download className={secondaryButton}>
            {t("export")}
          </a>
          {account.parentalConsent !== "pending" && (
            <button
              type="button"
              className={secondaryButton}
              disabled={busy}
              onClick={() => void syncEverything().then(() => router.refresh())}
            >
              {t("syncNow")}
            </button>
          )}
          <button
            type="button"
            className={secondaryButton}
            disabled={busy}
            onClick={signOut}
          >
            {t("signOut")}
          </button>
        </p>
        <p className="mt-4 text-sm text-muted">{t("purgeRule")}</p>
      </section>

      <section aria-labelledby="delete" className="mt-10">
        <h2 id="delete" className="text-xl font-semibold">
          {t("deleteTitle")}
        </h2>
        <p className="mt-2 text-muted">{t("deleteLead")}</p>
        {confirmDelete ? (
          <div
            role="group"
            aria-labelledby="delete-confirm"
            className="mt-4 rounded-xl border border-line p-4"
          >
            <p id="delete-confirm" className="font-medium">
              {t("deleteConfirm")}
            </p>
            <p className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                className={secondaryButton}
                disabled={busy}
                onClick={deleteAccount}
              >
                {t("deleteYes")}
              </button>
              <button
                type="button"
                className={secondaryButton}
                onClick={() => setConfirmDelete(false)}
              >
                {t("deleteNo")}
              </button>
            </p>
          </div>
        ) : (
          <p className="mt-4">
            <button
              type="button"
              className={secondaryButton}
              onClick={() => setConfirmDelete(true)}
            >
              {t("delete")}
            </button>
          </p>
        )}
      </section>
    </div>
  );
}
