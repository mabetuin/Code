"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { reportCreatedResponse } from "@/api/contract";
import { primaryButton } from "@/design/components/page";
import { Link } from "@/i18n/navigation";
import { MESSAGE_MAX, REPORT_CATEGORIES } from "../domain/reports";

const fieldClass =
  "min-h-11 w-full rounded-lg border border-line bg-bg px-3 py-2 text-fg";

export function ReportForm({ pagePath }: { pagePath: string }) {
  const t = useTranslations("report");
  const [category, setCategory] =
    useState<(typeof REPORT_CATEGORIES)[number]>("rule");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pagePath,
          category,
          message,
          ...(website ? { website } : {}),
        }),
      });
      if (response.status === 201) {
        setToken(reportCreatedResponse.parse(await response.json()).token);
      } else if (response.status === 429) {
        const data = (await response.json()) as { error?: string };
        setError(data.error === "busy" ? t("busy") : t("tooMany"));
      } else if (response.status === 400) {
        setError(t("invalid"));
      } else {
        setError(t("error"));
      }
    } catch {
      setError(t("error"));
    } finally {
      setBusy(false);
    }
  }

  if (token) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <p className="text-lg font-semibold">{t("sent")}</p>
        <p>{t("keepLink")}</p>
        <p>
          <Link href={`/report/${token}`} className={primaryButton}>
            {t("follow")}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div>
        <p className="font-medium">{t("page")}</p>
        <p className="break-all">{pagePath}</p>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium">{t("category")}</legend>
        {REPORT_CATEGORIES.map((c) => (
          <label key={c} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="category"
              value={c}
              checked={category === c}
              onChange={() => setCategory(c)}
              className="size-5"
            />
            {t(`categories.${c}`)}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor="report-message" className="font-medium">
          {t("message")}
        </label>
        <p id="report-hint" className="text-sm text-muted">
          {t("messageHint")}
        </p>
        <textarea
          id="report-message"
          required
          minLength={10}
          maxLength={MESSAGE_MAX}
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-describedby="report-hint"
          className={fieldClass}
        />
      </div>
      {/* Left empty by people; hidden from screen readers and keyboards. */}
      <div aria-hidden="true" className="hidden">
        <label>
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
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
          {busy ? t("sending") : t("send")}
        </button>
      </div>
    </form>
  );
}
