"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  openConsentChoices,
  readConsent,
  serverConsent,
  startConsent,
  subscribeConsent,
} from "./consent-store";

type AdsQueue = unknown[] & { requestNonPersonalizedAds?: number };

declare global {
  interface Window {
    adsbygoogle?: AdsQueue;
  }
}

let scriptLoaded = false;

/**
 * Non-personalised ads only (F38), requested after consent (F39), with the
 * age signal decided on the server (F40). Syntax from the AdSense help
 * (answers 9042142 and 9009582, read on 2026-12-22).
 */
function loadAdSense(client: string) {
  const queue: AdsQueue = (window.adsbygoogle = window.adsbygoogle ?? []);
  queue.requestNonPersonalizedAds = 1;
  if (scriptLoaded) return;
  scriptLoaded = true;
  const script = document.createElement("script");
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  script.async = true;
  script.crossOrigin = "anonymous";
  document.head.appendChild(script);
}

export type SlotProps = {
  client: string;
  adUnit: string;
  ageTreatment: 0 | 1;
  cmpScriptUrl: string;
  slot: number;
  pagePath: string;
  /** The first slot of the page also offers to change the choice. */
  showChoices: boolean;
};

export function AdSlot(props: SlotProps) {
  const t = useTranslations("ads");
  const consent = useSyncExternalStore(
    subscribeConsent,
    readConsent,
    serverConsent,
  );
  const pushed = useRef(false);

  useEffect(() => startConsent(props.cmpScriptUrl), [props.cmpScriptUrl]);

  useEffect(() => {
    if (consent !== "granted" || pushed.current) return;
    pushed.current = true;
    loadAdSense(props.client);
    (window.adsbygoogle ??= []).push({});
  }, [consent, props.client]);

  const choices = props.showChoices ? (
    <button
      type="button"
      onClick={openConsentChoices}
      className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
    >
      {t("choices")}
    </button>
  ) : null;

  if (consent !== "granted") {
    // Refused or not chosen yet: the slot stays empty, the service is complete.
    return choices ? <div className="mt-8">{choices}</div> : null;
  }

  return (
    <aside
      aria-label={t("label")}
      data-ad-slot-index={props.slot}
      className="mt-10"
    >
      <div className="rounded-lg border border-dashed border-line p-3">
        <p className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">
          {t("label")}
        </p>
        {/* Fixed size: the ad never moves the content (N14). */}
        <div className="flex h-[250px] items-center justify-center overflow-hidden">
          <ins
            className="adsbygoogle"
            style={{ display: "inline-block", width: 300, height: 250 }}
            data-ad-client={props.client}
            data-ad-slot={props.adUnit}
            data-tag-for-age-treatment={String(props.ageTreatment)}
          />
        </div>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4">
        <Link
          href={{
            pathname: "/ad-report",
            query: { page: props.pagePath, slot: String(props.slot) },
          }}
          className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
        >
          {t("report")}
        </Link>
        {choices}
      </div>
    </aside>
  );
}
