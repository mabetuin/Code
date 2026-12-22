"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useAccountSync, useSignedIn } from "./sync";

/** Mounted once per country (its layout): keeps the account in step. */
export function AccountSync({ country }: { country: string }) {
  useAccountSync(country);
  return null;
}

/** Where the progress is kept, said plainly under the progress pages. */
export function StorageNote() {
  const t = useTranslations("account");
  const signedIn = useSignedIn();
  if (signedIn)
    return <p className="text-sm text-muted">{t("storageSynced")}</p>;
  return (
    <div className="text-sm text-muted">
      <p>{t("storageLocal")}</p>
      <p>
        <Link
          href="/account"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          {t("storageCreate")}
        </Link>
      </p>
    </div>
  );
}
