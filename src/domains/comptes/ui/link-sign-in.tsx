"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { linkCheckResponse } from "@/api/contract";
import { primaryButton, secondaryButton } from "@/design/components/page";
import { Link, useRouter } from "@/i18n/navigation";
import type { ConsentAgeRow } from "../domain/age";
import { afterSignIn, errorOf, send } from "./api";
import { ErrorText } from "./messages";
import { useReloadOnNewLink } from "./use-new-link";
import { ProfileFields, type ProfileValue } from "./profile-fields";

type Check =
  | { state: "checking" }
  | { state: "none" }
  | ({ token: string } & ReturnType<typeof linkCheckResponse.parse>);

/** The token is read from the address fragment: it never reaches a server log. */
function tokenFromHash(): string | null {
  const match = window.location.hash.match(/token=([\w-]+)/);
  return match ? (match[1] as string) : null;
}

/**
 * Opening the link signs nothing in by itself (mail scanners open links):
 * the learner confirms, and a new address also gives its profile.
 */
export function LinkSignIn({
  locale,
  consentAges,
}: {
  locale: string;
  consentAges: readonly ConsentAgeRow[];
}) {
  const t = useTranslations("account");
  const router = useRouter();
  const [check, setCheck] = useState<Check>({ state: "checking" });
  const [profile, setProfile] = useState<ProfileValue>({
    residenceCountry: "",
    ageBand: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useReloadOnNewLink();

  useEffect(() => {
    const token = tokenFromHash();
    const done = (c: Check) => setCheck(c);
    if (!token) {
      queueMicrotask(() => done({ state: "none" }));
      return;
    }
    void send("/api/v1/auth/email/check", "POST", { token }).then(async (r) => {
      if (!r?.ok) return done({ state: "none" });
      done({ token, ...linkCheckResponse.parse(await r.json()) });
    });
  }, []);

  async function submit(event: FormEvent, token: string, known: boolean) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const response = await send("/api/v1/auth/email/verify", "POST", {
      token,
      locale,
      ...(known ? {} : { profile }),
    });
    if (!response?.ok) {
      setBusy(false);
      setError(await errorOf(response));
      return;
    }
    await afterSignIn(response);
    window.history.replaceState(null, "", window.location.pathname);
    router.replace("/account");
  }

  if (check.state === "checking")
    return <p role="status">{t("linkChecking")}</p>;
  if (check.state !== "valid")
    return (
      <div>
        <p role="alert" className="text-lg">
          {t("linkInvalid")}
        </p>
        <p className="mt-6">
          <Link href="/account" className={secondaryButton}>
            {t("linkAgain")}
          </Link>
        </p>
      </div>
    );

  const { token, known } = check;
  return (
    <form onSubmit={(e) => submit(e, token, known)}>
      {known ? (
        <p className="text-lg">{t("linkKnown")}</p>
      ) : (
        <>
          <p className="mb-6 text-lg">{t("linkNew")}</p>
          <ProfileFields
            value={profile}
            onChange={setProfile}
            consentAges={consentAges}
            locale={locale}
          />
          <p className="mt-4 text-sm text-muted">{t("purgeRule")}</p>
        </>
      )}
      <ErrorText code={error} />
      <p className="mt-6">
        <button type="submit" className={primaryButton} disabled={busy}>
          {known ? t("signIn") : t("createAccount")}
        </button>
      </p>
    </form>
  );
}
