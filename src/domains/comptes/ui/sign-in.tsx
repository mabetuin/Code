"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { primaryButton, secondaryButton } from "@/design/components/page";
import { Link, useRouter } from "@/i18n/navigation";
import {
  afterSignIn,
  errorOf,
  passkeysSupported,
  send,
  signInWithPasskey,
} from "./api";
import { ErrorText } from "./messages";

const noop = () => () => {};

/** F12, signed out: one address field, or a passkey. Nothing else is asked here. */
export function SignIn({ locale }: { locale: string }) {
  const t = useTranslations("account");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passkeys = useSyncExternalStore(noop, passkeysSupported, () => false);

  async function requestLink(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const response = await send("/api/v1/auth/email", "POST", {
      email,
      locale,
    });
    setBusy(false);
    if (response?.status === 202) setSentTo(email);
    else setError(await errorOf(response));
  }

  async function passkeySignIn() {
    setBusy(true);
    setError(null);
    const result = await signInWithPasskey();
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    await afterSignIn(result.value);
    router.refresh();
  }

  return (
    <div>
      {sentTo ? (
        <div role="status" className="rounded-xl bg-surface p-5">
          <p className="text-lg font-medium">
            {t("linkSent", { email: sentTo })}
          </p>
          <p className="mt-2 text-muted">{t("linkSentHint")}</p>
          <button
            type="button"
            className={`${secondaryButton} mt-4`}
            onClick={() => setSentTo(null)}
          >
            {t("linkAnother")}
          </button>
        </div>
      ) : (
        <form onSubmit={requestLink}>
          <label htmlFor="email" className="block font-medium">
            {t("email")}
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email webauthn"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 min-h-12 w-full rounded-lg border border-line bg-bg px-3 text-lg"
          />
          <p className="mt-2 text-sm text-muted">{t("emailHint")}</p>
          <p className="mt-4">
            <button type="submit" className={primaryButton} disabled={busy}>
              {t("sendLink")}
            </button>
          </p>
        </form>
      )}

      <ErrorText code={error} />

      {passkeys && (
        <section aria-labelledby="passkey" className="mt-10">
          <h2 id="passkey" className="text-xl font-semibold">
            {t("passkeyTitle")}
          </h2>
          <p className="mt-1 text-muted">{t("passkeyHint")}</p>
          <p className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className={secondaryButton}
              disabled={busy}
              onClick={passkeySignIn}
            >
              {t("passkeySignIn")}
            </button>
            <Link href="/account/passkey" className={secondaryButton}>
              {t("passkeyCreate")}
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}
