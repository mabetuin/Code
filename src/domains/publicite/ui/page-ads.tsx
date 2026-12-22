import { cache } from "react";
import { getDb } from "@/db/client";
import { currentUser } from "@/domains/comptes/infra/http";
import type { PageType } from "../domain/policy";
import { audienceOf, slotDecisions } from "../infra/ads-repository";
import { AdSlot } from "./ad-slot";

/** Decided once per request, for every slot of the page (F37, F40). */
const decisionsFor = cache(
  async (pageType: PageType, country: string | null, locale: string) =>
    slotDecisions(getDb(), {
      pageType,
      country,
      locale,
      audience: audienceOf(await currentUser()),
    }),
);

/**
 * One ad slot of a page. Renders nothing when the slot may not carry an ad:
 * forbidden page, declared minor, switch off, no provider or no consent
 * platform. No script of any third party is then sent to the browser.
 */
export async function PageAd({
  pageType,
  slot,
  country,
  locale,
  pagePath,
}: {
  pageType: PageType;
  slot: 1 | 2;
  country: string | null;
  locale: string;
  pagePath: string;
}) {
  const decisions = await decisionsFor(pageType, country, locale);
  const decision = decisions[slot - 1];
  if (!decision?.show) return null;
  const firstShown = decisions.findIndex((d) => d.show) === slot - 1;
  return (
    <AdSlot
      client={decision.client}
      adUnit={decision.adUnit}
      ageTreatment={decision.ageTreatment}
      cmpScriptUrl={decision.cmpScriptUrl}
      slot={slot}
      pagePath={pagePath}
      showChoices={firstShown}
    />
  );
}
