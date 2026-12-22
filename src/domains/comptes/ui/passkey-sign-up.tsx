"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { primaryButton } from "@/design/components/page";
import { useRouter } from "@/i18n/navigation";
import type { ConsentAgeRow } from "../domain/age";
import { afterSignIn, createPasskey } from "./api";
import { ErrorText } from "./messages";
import { ProfileFields, type ProfileValue } from "./profile-fields";

/** F12: an account with a passkey only, without any e-mail address. */
export function PasskeySignUp({
  locale,
  consentAges,
}: {
  locale: string;
  consentAges: readonly ConsentAgeRow[];
}) {
  const t = useTranslations("account");
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileValue>({
    residenceCountry: "",
    ageBand: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await createPasskey({ profile, locale });
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    await afterSignIn(result.value);
    router.replace("/account");
  }

  return (
    <form onSubmit={submit}>
      <ProfileFields
        value={profile}
        onChange={setProfile}
        consentAges={consentAges}
        locale={locale}
      />
      <p className="mt-4 text-sm text-muted">{t("purgeRuleNoEmail")}</p>
      <ErrorText code={error} />
      <p className="mt-6">
        <button type="submit" className={primaryButton} disabled={busy}>
          {t("passkeyCreateSubmit")}
        </button>
      </p>
    </form>
  );
}
