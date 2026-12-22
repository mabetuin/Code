"use client";

import { useTranslations } from "next-intl";

const KNOWN = [
  "offline",
  "rate_limited",
  "passkey_cancelled",
  "passkey_refused",
  "invalid_link",
  "last_sign_in_method",
] as const;
type Known = (typeof KNOWN)[number];

/** An error said in words, announced to screen readers. */
export function ErrorText({ code }: { code: string | null }) {
  const t = useTranslations("account");
  if (!code) return null;
  const known = (KNOWN as readonly string[]).includes(code)
    ? (code as Known)
    : null;
  return (
    <p role="alert" className="mt-4 rounded-lg border border-line p-3">
      {known ? t(`error_${known}`) : t("error_server")}
    </p>
  );
}
