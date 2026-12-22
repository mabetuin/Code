"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { consentCheckResponse } from "@/api/contract";
import { primaryButton, secondaryButton } from "@/design/components/page";
import { errorOf, send } from "./api";
import { ErrorText } from "./messages";
import { useReloadOnNewLink } from "./use-new-link";

type View =
  | { state: "checking" }
  | { state: "done"; decision: "granted" | "refused" }
  | ({ token: string } & ReturnType<typeof consentCheckResponse.parse>);

/** F13, the parent's page: what the account keeps, then accept or refuse. */
export function ParentalConsent({ locale }: { locale: string }) {
  const t = useTranslations("consent");
  const [view, setView] = useState<View>({ state: "checking" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useReloadOnNewLink();

  useEffect(() => {
    const token = window.location.hash.match(/token=([\w-]+)/)?.[1];
    const done = (v: View) => setView(v);
    if (!token) {
      queueMicrotask(() => done({ token: "", state: "unknown" }));
      return;
    }
    void send("/api/v1/parental-consent/check", "POST", { token }).then(
      async (r) => {
        if (!r?.ok) return done({ token, state: "unknown" });
        done({ token, ...consentCheckResponse.parse(await r.json()) });
      },
    );
  }, []);

  async function decide(token: string, decision: "grant" | "refuse") {
    setBusy(true);
    setError(null);
    const r = await send("/api/v1/parental-consent/decide", "POST", {
      token,
      decision,
    });
    setBusy(false);
    if (!r?.ok) {
      setError(await errorOf(r));
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    setView({
      state: "done",
      decision: decision === "grant" ? "granted" : "refused",
    });
  }

  if (view.state === "checking") return <p role="status">{t("checking")}</p>;
  if (view.state === "done")
    return (
      <p role="status" className="text-lg">
        {view.decision === "granted" ? t("granted") : t("refused")}
      </p>
    );
  if (view.state !== "valid")
    return (
      <p role="alert" className="text-lg">
        {view.state === "decided" ? t("alreadyDecided") : t("invalid")}
      </p>
    );

  const country =
    new Intl.DisplayNames([locale], { type: "region" }).of(
      (view.residenceCountry ?? "").toUpperCase(),
    ) ?? view.residenceCountry;
  const token = view.token;
  return (
    <div>
      <p className="text-lg">
        {t("lead", { age: view.age ?? 16, country: country ?? "" })}
      </p>
      <h2 className="mt-8 text-xl font-semibold">{t("keptTitle")}</h2>
      <ul className="mt-2 list-disc pl-6">
        <li>{t("kept1")}</li>
        <li>{t("kept2")}</li>
        <li>{t("kept3")}</li>
      </ul>
      <h2 className="mt-8 text-xl font-semibold">{t("neverTitle")}</h2>
      <ul className="mt-2 list-disc pl-6">
        <li>{t("never1")}</li>
        <li>{t("never2")}</li>
      </ul>
      <p className="mt-6 text-muted">{t("rights")}</p>
      <ErrorText code={error} />
      <p className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          className={primaryButton}
          disabled={busy}
          onClick={() => decide(token, "grant")}
        >
          {t("grant")}
        </button>
        <button
          type="button"
          className={secondaryButton}
          disabled={busy}
          onClick={() => decide(token, "refuse")}
        >
          {t("refuse")}
        </button>
      </p>
    </div>
  );
}
