"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { REPORT_STATUSES } from "@/domains/editorial/domain/reports";
import { STAFF_ROLES } from "@/domains/editorial/domain/roles";
import { CONTENT_ACTIONS } from "@/domains/editorial/domain/workflow";
import {
  applyContentAction,
  restoreContentVersion,
  writeTexts,
} from "@/domains/editorial/infra/contents-workflow";
import { answerReport } from "@/domains/editorial/infra/reports-repository";
import {
  applyRuleAction,
  scheduleFromBackOffice,
} from "@/domains/editorial/infra/rules-workflow";
import {
  grantRole,
  revokeRole,
} from "@/domains/editorial/infra/staff-repository";
import {
  currentStaff,
  type Staff,
} from "@/domains/editorial/infra/staff-session";
import {
  importXliff,
  type ImportReport,
} from "@/domains/editorial/infra/xliff-repository";
import {
  ruleValueSchema,
  type RuleValue,
} from "@/domains/regles/domain/values";
import { getEnv } from "@/env";
import { routing } from "@/i18n/routing";

/**
 * Every action checks the session and the role itself: hiding a button is
 * not a protection (Next.js guide on Server Actions). Next.js rejects a
 * request whose Origin is another site; one without Origin is refused here.
 */
async function staffOrThrow(): Promise<Staff> {
  const origin = (await headers()).get("origin");
  if (origin !== new URL(getEnv().APP_URL).origin)
    redirect("/admin?err=forbidden");
  const session = await currentStaff();
  if (session.state !== "staff") redirect("/admin");
  return session;
}

const uuid = z.uuid();
const back = (
  path: string,
  result: { ok: boolean; reason?: string },
  ok: string,
) =>
  redirect(
    `${path}${path.includes("?") ? "&" : "?"}${result.ok ? `ok=${ok}` : `err=${result.reason ?? "invalid"}`}`,
  );

export async function contentAction(formData: FormData) {
  const staff = await staffOrThrow();
  const parsed = z
    .object({ versionId: uuid, itemId: uuid, action: z.enum(CONTENT_ACTIONS) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin?err=invalid");
  const { versionId, itemId, action } = parsed.data;
  const result = await applyContentAction(getDb(), {
    versionId,
    action,
    actor: staff,
  });
  const done = result.ok && result.to === "reviewed" ? "review" : action;
  back(`/admin/contents/${itemId}`, result, done);
}

export async function restoreAction(formData: FormData) {
  const staff = await staffOrThrow();
  const parsed = z
    .object({ versionId: uuid, itemId: uuid })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin?err=invalid");
  const result = await restoreContentVersion(getDb(), {
    versionId: parsed.data.versionId,
    actor: staff,
  });
  back(`/admin/contents/${parsed.data.itemId}`, result, "restore");
}

export async function saveTextsAction(formData: FormData) {
  const staff = await staffOrThrow();
  const itemId = uuid.safeParse(formData.get("itemId"));
  const locale = z.enum(routing.locales).safeParse(formData.get("locale"));
  if (!itemId.success || !locale.success) redirect("/admin?err=invalid");
  const texts: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("text:") && typeof value === "string") {
      texts[key.slice(5)] = value.replace(/\r\n/g, "\n").trim();
    }
  }
  const result = await writeTexts(getDb(), {
    itemId: itemId.data,
    locale: locale.data,
    texts,
    actor: staff,
  });
  if (!result.ok) {
    redirect(
      `/admin/contents/${itemId.data}/edit?locale=${locale.data}&err=${result.reason}`,
    );
  }
  redirect(`/admin/contents/${itemId.data}?ok=edit`);
}

const scheduleForm = z.object({
  country: z.string().regex(/^[a-z]{2}$/),
  key: z.string().regex(/^[a-z0-9_.]+$/),
  kind: z.enum(["number", "none", "prohibited", "unknown"]),
  number: z.string().optional(),
  validFrom: z.iso.date(),
  sourceUrl: z.url({ protocol: /^https$/ }),
  sourceRef: z.string().trim().min(3).max(300),
  sourceConsultedAt: z.iso.date(),
});

export async function scheduleAction(formData: FormData) {
  const staff = await staffOrThrow();
  const parsed = scheduleForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const country = String(formData.get("country") ?? "fr");
    redirect(`/admin/rules?country=${encodeURIComponent(country)}&err=invalid`);
  }
  const f = parsed.data;
  const number = (f.number ?? "").trim().replace(",", ".");
  let value: RuleValue | null = null;
  if (f.kind !== "unknown") {
    const checked = ruleValueSchema.safeParse(
      f.kind === "number"
        ? { kind: "number", value: number === "" ? Number.NaN : Number(number) }
        : { kind: f.kind },
    );
    if (!checked.success)
      redirect(`/admin/rules?country=${f.country}&err=invalid`);
    value = checked.data;
  }
  const result = await scheduleFromBackOffice(getDb(), {
    country: f.country,
    key: f.key,
    value,
    validFrom: f.validFrom,
    sourceUrl: f.sourceUrl,
    sourceRef: f.sourceRef,
    sourceConsultedAt: f.sourceConsultedAt,
    actor: staff,
  });
  if (!result.ok) {
    const detail = result.detail
      ? `&detail=${encodeURIComponent(result.detail)}`
      : "";
    redirect(
      `/admin/rules?country=${f.country}&err=${result.reason}${detail}#${f.key}`,
    );
  }
  redirect(
    `/admin/rules?country=${f.country}&ok=schedule&affected=${result.affected.length}&sent=${result.translationsSentToReview}&rule=${f.key}#${f.key}`,
  );
}

export async function ruleAction(formData: FormData) {
  const staff = await staffOrThrow();
  const parsed = z
    .object({
      versionId: uuid,
      country: z.string().regex(/^[a-z]{2}$/),
      action: z.enum(["validate", "retire"]),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/rules?err=invalid");
  const { versionId, country, action } = parsed.data;
  const result = await applyRuleAction(getDb(), {
    versionId,
    action,
    actor: staff,
  });
  back(`/admin/rules?country=${country}`, result, action);
}

/** Import result kept only for the redirect that follows (no storage). */
export async function importAction(
  _previous: ImportReport | null,
  formData: FormData,
): Promise<ImportReport> {
  const staff = await staffOrThrow();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choisissez un fichier XLIFF." };
  }
  if (file.size > 900 * 1024) {
    return {
      ok: false,
      error:
        "Fichier trop volumineux (900 Kio au plus) : exportez moins de contenus à la fois.",
    };
  }
  return importXliff(getDb(), { xml: await file.text(), actor: staff });
}

export async function answerAction(formData: FormData) {
  const staff = await staffOrThrow();
  const parsed = z
    .object({
      reportId: uuid,
      status: z.enum(REPORT_STATUSES),
      answer: z.string().max(2000),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/reports?err=invalid");
  const result = await answerReport(getDb(), { ...parsed.data, actor: staff });
  back(`/admin/reports/${parsed.data.reportId}`, result, "answer");
}

const optional = (v: FormDataEntryValue | null) =>
  typeof v === "string" && v !== "" ? v : null;

export async function grantAction(formData: FormData) {
  const staff = await staffOrThrow();
  if (!staff.grants.some((g) => g.role === "admin"))
    redirect("/admin?err=forbidden");
  const parsed = z
    .object({ email: z.email().max(254), role: z.enum(STAFF_ROLES) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/staff?err=invalid");
  const result = await grantRole(getDb(), {
    email: parsed.data.email,
    grant: {
      role: parsed.data.role,
      country: optional(formData.get("country")),
      locale: optional(formData.get("locale")),
    },
    grantedBy: staff.id,
  });
  back("/admin/staff", result, "grant");
}

export async function revokeAction(formData: FormData) {
  const staff = await staffOrThrow();
  if (!staff.grants.some((g) => g.role === "admin"))
    redirect("/admin?err=forbidden");
  const roleId = uuid.safeParse(formData.get("roleId"));
  if (!roleId.success) redirect("/admin/staff?err=invalid");
  const result = await revokeRole(getDb(), {
    roleId: roleId.data,
    revokedBy: staff.id,
  });
  back("/admin/staff", result, "revoke");
}
