"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { currentStaff } from "@/domains/editorial/infra/staff-session";
import {
  BLOCKED_CATEGORIES,
  PAGE_TYPES,
  maxSlots,
  placementSchema,
  settingsSchema,
} from "@/domains/publicite/domain/policy";
import {
  deletePlacement,
  loadSettings,
  savePlacement,
  saveSettings,
} from "@/domains/publicite/infra/ads-repository";
import { forgetAdsCspCache } from "@/domains/publicite/infra/ads-csp";
import { getEnv } from "@/env";

/** Advertising is managed by the administrator of the roles, not by editors. */
async function adminOrThrow(): Promise<string> {
  const origin = (await headers()).get("origin");
  if (origin !== new URL(getEnv().APP_URL).origin)
    redirect("/admin?err=forbidden");
  const session = await currentStaff();
  if (
    session.state !== "staff" ||
    !session.grants.some((g) => g.role === "admin")
  ) {
    redirect("/admin?err=forbidden");
  }
  return session.id;
}

const text = (v: FormDataEntryValue | null) =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : null;

/** F37: one click switches every ad off (or on), without deployment. */
export async function toggleAdsAction(formData: FormData) {
  const by = await adminOrThrow();
  const settings = await loadSettings(getDb());
  const enabled = formData.get("enabled") === "true";
  await saveSettings(getDb(), { ...settings, enabled }, by);
  forgetAdsCspCache();
  redirect(`/admin/ads?ok=${enabled ? "ads_on" : "ads_off"}`);
}

export async function saveAdSettingsAction(formData: FormData) {
  const by = await adminOrThrow();
  const current = await loadSettings(getDb());
  const parsed = settingsSchema.safeParse({
    enabled: current.enabled,
    provider: formData.get("provider"),
    adsenseClient: text(formData.get("adsenseClient")),
    cmp: formData.get("cmp"),
    cmpScriptUrl: text(formData.get("cmpScriptUrl")),
    blockedCategories: formData
      .getAll("blocked")
      .filter((c) => BLOCKED_CATEGORIES.some((b) => b.code === c)),
  });
  if (!parsed.success) redirect("/admin/ads?err=invalid");
  await saveSettings(getDb(), parsed.data, by);
  forgetAdsCspCache();
  redirect("/admin/ads?ok=ads_settings");
}

export async function savePlacementAction(formData: FormData) {
  await adminOrThrow();
  const parsed = placementSchema.safeParse({
    pageType: formData.get("pageType"),
    slot: Number(formData.get("slot")),
    country: text(formData.get("country")),
    locale: text(formData.get("locale")),
    adUnit: text(formData.get("adUnit")),
    enabled: formData.get("enabled") === "on",
  });
  if (
    !parsed.success ||
    !z.enum(PAGE_TYPES).safeParse(parsed.data.pageType).success ||
    parsed.data.slot > maxSlots(parsed.data.pageType)
  ) {
    redirect("/admin/ads?err=invalid_placement");
  }
  await savePlacement(getDb(), parsed.data);
  redirect("/admin/ads?ok=placement");
}

export async function deletePlacementAction(formData: FormData) {
  await adminOrThrow();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/ads?err=invalid");
  await deletePlacement(getDb(), id.data);
  redirect("/admin/ads?ok=placement_deleted");
}
