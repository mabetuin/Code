/**
 * Dated rule versions (F20, F21). Dates are ISO calendar dates (YYYY-MM-DD),
 * compared as strings. A version applies on `validFrom ≤ date < validTo`;
 * a null `validFrom` means "in force, entry date not documented".
 */
export type RuleStatus = "draft" | "validated" | "retired";

export type DatedVersion = {
  id: string;
  validFrom: string | null;
  validTo: string | null;
  status: RuleStatus;
};

/** production: only validated versions. preview: drafts too (demo, back-office). */
export type RuleMode = "production" | "preview";

export class RuleScheduleError extends Error {
  override name = "RuleScheduleError";
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function usable(version: DatedVersion, mode: RuleMode): boolean {
  if (version.status === "retired") return false;
  return mode === "preview" || version.status === "validated";
}

function startsBy(version: DatedVersion, date: string): boolean {
  return version.validFrom === null || version.validFrom <= date;
}

function endsAfter(version: DatedVersion, date: string): boolean {
  return version.validTo === null || date < version.validTo;
}

function byStartDesc(a: DatedVersion, b: DatedVersion): number {
  return (b.validFrom ?? "").localeCompare(a.validFrom ?? "");
}

/** The version in force on `date`, or null if none is usable. */
export function applicableVersion<V extends DatedVersion>(
  versions: readonly V[],
  date: string,
  mode: RuleMode,
): V | null {
  const candidates = versions
    .filter((v) => usable(v, mode) && startsBy(v, date) && endsAfter(v, date))
    .sort(byStartDesc);
  return candidates[0] ?? null;
}

/** The next version scheduled strictly after `date`, if any. */
export function upcomingVersion<V extends DatedVersion>(
  versions: readonly V[],
  date: string,
  mode: RuleMode,
): V | null {
  const future = versions
    .filter(
      (v) => usable(v, mode) && v.validFrom !== null && v.validFrom > date,
    )
    .sort((a, b) => (a.validFrom ?? "").localeCompare(b.validFrom ?? ""));
  return future[0] ?? null;
}

/**
 * Plans the insertion of a version starting on `validFrom`: the version that
 * would still be open on that date gets closed there. Overlapping an already
 * scheduled later version is refused.
 */
export function planNewVersion(
  versions: readonly DatedVersion[],
  validFrom: string,
): { close: { id: string; validTo: string } | null } {
  if (!ISO_DATE.test(validFrom)) {
    throw new RuleScheduleError(`Date invalide : ${validFrom} (AAAA-MM-JJ)`);
  }
  const active = versions.filter((v) => v.status !== "retired");
  const later = active.find(
    (v) => v.validFrom !== null && v.validFrom > validFrom,
  );
  if (later) {
    throw new RuleScheduleError(
      `Une version est déjà programmée à partir du ${later.validFrom} ; modifiez-la plutôt.`,
    );
  }
  const open = active.find(
    (v) => startsBy(v, validFrom) && endsAfter(v, validFrom),
  );
  return { close: open ? { id: open.id, validTo: validFrom } : null };
}
