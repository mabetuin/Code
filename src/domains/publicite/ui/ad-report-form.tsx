"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { primaryButton } from "@/design/components/page";
import { AD_REPORT_REASONS } from "../domain/reports";

const fieldClass =
  "min-h-11 w-full rounded-lg border border-line bg-bg px-3 py-2 text-fg";

type Reason = (typeof AD_REPORT_REASONS)[number];

/** F41: report the ad shown in a slot. The site does not know the ad itself. */
export function AdReportForm({
  pagePath,
  slot,
}: {
  pagePath: string;
  slot: number;
}) {
  const t = useTranslations("ads");
  const [reason, setReason] = useState<Reason>("blocked_category");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/ad-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pagePath, slot, reason, message }),
      });
      if (response.status === 201) setSent(true);
      else if (response.status === 429) setError(t("tooMany"));
      else setError(t("error"));
    } catch {
      setError(t("error"));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className="text-lg font-semibold">
        {t("sent")}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div>
        <p className="font-medium">{t("page")}</p>
        <p className="break-all">{pagePath}</p>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium">{t("reason")}</legend>
        {AD_REPORT_REASONS.map((r) => (
          <label key={r} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="reason"
              value={r}
              checked={reason === r}
              onChange={() => setReason(r)}
              className="size-5"
            />
            {t(`reasons.${r}`)}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor="ad-report-message" className="font-medium">
          {t("message")}
        </label>
        <p id="ad-report-hint" className="text-sm text-muted">
          {t("messageHint")}
        </p>
        <textarea
          id="ad-report-message"
          maxLength={1000}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-describedby="ad-report-hint"
          className={fieldClass}
        />
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-lg bg-warn-bg px-4 py-3 font-medium text-warn-fg"
        >
          {error}
        </p>
      ) : null}
      <div>
        <button type="submit" disabled={busy} className={primaryButton}>
          {t("send")}
        </button>
      </div>
    </form>
  );
}
