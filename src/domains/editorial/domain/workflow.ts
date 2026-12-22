import type { ContentStatus } from "@/domains/contenus/domain/versions";
import type { RuleStatus } from "@/domains/regles/domain/versions";
import { can, type Grant } from "./roles";

/**
 * F22: the validation circuit of the specification (§5): writing, review by
 * a national expert, translation reviewed by a native speaker, publication.
 *
 * Source text:  author or expert submits → expert of the country validates →
 *               expert publishes.
 * Translation:  translator of the language submits → reviewer of the
 *               language reads it (reviewed) → expert of the country
 *               validates, then publishes once the source is published and
 *               the translation is up to date.
 *
 * Nobody validates their own text. Content written by Claude has no creator
 * account: any human expert or reviewer may validate it, never Claude.
 */
export const CONTENT_ACTIONS = [
  "submit",
  "approve",
  "reject",
  "publish",
  "archive",
] as const;
export type ContentAction = (typeof CONTENT_ACTIONS)[number];

type Transition = { from: readonly ContentStatus[]; to: ContentStatus };

const TRANSITIONS: Record<ContentAction, Transition> = {
  submit: { from: ["draft", "to_review"], to: "in_review" },
  approve: { from: ["in_review"], to: "validated" },
  reject: { from: ["in_review", "reviewed", "validated"], to: "draft" },
  publish: { from: ["validated"], to: "published" },
  archive: { from: ["published"], to: "archived" },
};

/**
 * A translation is validated in two steps (rule 2): the native reviewer
 * reads it (in review → reviewed), then the country's expert validates it
 * (reviewed → validated). Only the expert passes a content to "validated".
 */
const TRANSLATION_APPROVALS: Record<"reviewer" | "expert", Transition> = {
  reviewer: { from: ["in_review"], to: "reviewed" },
  expert: { from: ["reviewed"], to: "validated" },
};

export type Refusal =
  | "forbidden"
  | "invalid_transition"
  | "own_work"
  | "stale"
  | "source_not_published"
  | "no_value";

export type Decision<S> = { ok: true; to: S } | { ok: false; reason: Refusal };

export type ContentContext = {
  status: ContentStatus;
  /** Version in the item's source language. */
  isSource: boolean;
  /** Country of the item, or the common core. */
  scope: string;
  locale: string;
  /** Account that wrote the version; null for loaded or generated content. */
  creatorId: string | null;
  /** Translation made from an older source text (F23). */
  stale: boolean;
  /** For a translation: the source text is published. */
  sourcePublished: boolean;
};

type Actor = { actorId: string; grants: readonly Grant[] };

/** The transition the actor may make with this action, or null if forbidden. */
function transitionFor(
  action: ContentAction,
  ctx: ContentContext,
  grants: readonly Grant[],
): Transition | null {
  const expert = can(grants, "expert", { country: ctx.scope });
  const reviewer = can(grants, "reviewer", { locale: ctx.locale });
  const base = TRANSITIONS[action];
  if (action === "publish" || action === "archive") return expert ? base : null;
  if (ctx.isSource) {
    if (action === "submit")
      return expert || can(grants, "author", { country: ctx.scope })
        ? base
        : null;
    return expert ? base : null;
  }
  if (action === "submit")
    return can(grants, "translator", { locale: ctx.locale }) ? base : null;
  if (action === "approve") {
    // The step depends on the status: the reviewer reads, the expert validates.
    if (ctx.status === "reviewed")
      return expert ? TRANSLATION_APPROVALS.expert : null;
    return reviewer ? TRANSLATION_APPROVALS.reviewer : null;
  }
  // reject: the reviewer during the reading, the expert afterwards.
  if (ctx.status === "in_review") return reviewer ? base : null;
  return expert ? base : null;
}

export function checkContentAction(
  input: Actor & ContentContext & { action: ContentAction },
): Decision<ContentStatus> {
  const { action, actorId, grants, ...ctx } = input;
  const transition = transitionFor(action, ctx, grants);
  if (!transition) return { ok: false, reason: "forbidden" };
  if (!transition.from.includes(ctx.status))
    return { ok: false, reason: "invalid_transition" };
  if (
    (action === "approve" || action === "reject") &&
    ctx.creatorId === actorId
  )
    return { ok: false, reason: "own_work" };
  if (!ctx.isSource && action !== "reject" && action !== "archive") {
    if (ctx.stale) return { ok: false, reason: "stale" };
    if (action === "publish" && !ctx.sourcePublished)
      return { ok: false, reason: "source_not_published" };
  }
  return { ok: true, to: transition.to };
}

/** Actions the actor may take now, for the buttons of the back-office. */
export function contentActionsFor(
  input: Actor & ContentContext,
): ContentAction[] {
  return CONTENT_ACTIONS.filter(
    (action) => checkContentAction({ ...input, action }).ok,
  );
}

/** May the actor write a new version (edit, restore, import)? */
export function canWrite(
  grants: readonly Grant[],
  ctx: { isSource: boolean; scope: string; locale: string },
): boolean {
  return ctx.isSource
    ? can(grants, "author", { country: ctx.scope }) ||
        can(grants, "expert", { country: ctx.scope })
    : can(grants, "translator", { locale: ctx.locale });
}

type PublishableVersion = {
  id: string;
  locale: string;
  number: number;
  status: ContentStatus;
};

/** Publishing a version archives the language's earlier published versions. */
export function planPublish(
  versions: readonly PublishableVersion[],
  versionId: string,
): { archive: string[] } {
  const target = versions.find((v) => v.id === versionId);
  if (!target) return { archive: [] };
  return {
    archive: versions
      .filter(
        (v) =>
          v.id !== versionId &&
          v.locale === target.locale &&
          v.status === "published",
      )
      .map((v) => v.id),
  };
}

// ---------------------------------------------------------------- Rules

export type RuleAction = "schedule" | "validate" | "retire";

export function checkRuleAction(
  input: Actor & {
    action: RuleAction;
    /** Null when scheduling a new version. */
    status: RuleStatus | null;
    country: string;
    creatorId: string | null;
    hasValue: boolean;
  },
): Decision<RuleStatus> {
  const { action, actorId, grants, status, country } = input;
  const expert = can(grants, "expert", { country });
  if (action === "schedule") {
    if (!expert && !can(grants, "author", { country }))
      return { ok: false, reason: "forbidden" };
    return { ok: true, to: "draft" };
  }
  if (!expert) return { ok: false, reason: "forbidden" };
  if (action === "validate") {
    if (status !== "draft") return { ok: false, reason: "invalid_transition" };
    if (input.creatorId === actorId) return { ok: false, reason: "own_work" };
    if (!input.hasValue) return { ok: false, reason: "no_value" };
    return { ok: true, to: "validated" };
  }
  if (status === "retired" || status === null)
    return { ok: false, reason: "invalid_transition" };
  return { ok: true, to: "retired" };
}

type DatedRow = {
  id: string;
  validFrom: string | null;
  validTo: string | null;
  status: RuleStatus;
};

/**
 * Retiring a scheduled version undoes its scheduling: the version it had
 * closed on its start date is reopened up to its own end date.
 */
export function planRetire(
  versions: readonly DatedRow[],
  versionId: string,
): { reopen: { id: string; validTo: string | null } | null } {
  const target = versions.find((v) => v.id === versionId);
  if (!target?.validFrom) return { reopen: null };
  const closed = versions.find(
    (v) =>
      v.id !== versionId &&
      v.status !== "retired" &&
      v.validTo === target.validFrom,
  );
  return {
    reopen: closed ? { id: closed.id, validTo: target.validTo } : null,
  };
}

/** Plain French for the back-office. */
export const REFUSAL_LABELS: Record<Refusal, string> = {
  forbidden:
    "Votre rôle ne permet pas cette action pour ce pays ou cette langue.",
  invalid_transition:
    "Cette action ne s'applique pas à une version dans cet état.",
  own_work: "Une autre personne doit valider ce que vous avez écrit.",
  stale:
    "Le texte source a changé : la traduction doit d'abord être mise à jour.",
  source_not_published: "Le texte source doit être publié avant sa traduction.",
  no_value: "Une règle sans valeur sourcée ne peut pas être validée.",
};

export const STATUS_LABELS: Record<ContentStatus | RuleStatus, string> = {
  draft: "Brouillon",
  in_review: "En relecture",
  to_review: "À revoir",
  reviewed: "Relu, à valider",
  validated: "Validé",
  published: "Publié",
  archived: "Archivé",
  retired: "Retiré",
};

export const ACTION_LABELS: Record<ContentAction, string> = {
  submit: "Envoyer en relecture",
  approve: "Valider",
  reject: "Renvoyer en brouillon",
  publish: "Publier",
  archive: "Retirer de la publication",
};
