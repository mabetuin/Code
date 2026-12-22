import type { AgeBand } from "./age";
import type { LearnerSnapshot, SyncedPrefs } from "./sync";

/**
 * F15: everything the platform keeps about a learner, as one readable JSON
 * document. Secrets (token and session hashes, passkey public keys,
 * challenges) are left out: they identify nothing and are useless outside.
 */
export const EXPORT_FORMAT = 1;

export type ExportInput = {
  user: {
    id: string;
    email: string | null;
    residenceCountry: string;
    ageBand: AgeBand;
    parentalConsent: "not_required" | "pending" | "granted";
    locale: string;
    createdAt: Date;
    lastActiveAt: Date;
    purgeNoticeAt: Date | null;
    prefs: SyncedPrefs | null;
  };
  passkeys: {
    credentialId: string;
    createdAt: Date;
    lastUsedAt: Date | null;
    transports: string[];
  }[];
  consents: {
    parentEmail: string;
    status: "pending" | "granted" | "refused";
    createdAt: Date;
    decidedAt: Date | null;
  }[];
  progress: {
    countryCode: string;
    snapshot: LearnerSnapshot;
    updatedAt: Date;
  }[];
  generatedAt: Date;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export function buildExport(input: ExportInput) {
  const { user } = input;
  return {
    format: EXPORT_FORMAT,
    generatedAt: input.generatedAt.toISOString(),
    account: {
      id: user.id,
      email: user.email,
      residenceCountry: user.residenceCountry,
      ageBand: user.ageBand,
      parentalConsent: user.parentalConsent,
      interfaceLanguage: user.locale,
      createdAt: user.createdAt.toISOString(),
      lastActiveAt: user.lastActiveAt.toISOString(),
      deletionNoticeSentAt: iso(user.purgeNoticeAt),
      settings: user.prefs,
    },
    passkeys: input.passkeys.map((p) => ({
      credentialId: p.credentialId,
      transports: p.transports,
      createdAt: p.createdAt.toISOString(),
      lastUsedAt: iso(p.lastUsedAt),
    })),
    parentalConsents: input.consents.map((c) => ({
      parentEmail: c.parentEmail,
      status: c.status,
      requestedAt: c.createdAt.toISOString(),
      decidedAt: iso(c.decidedAt),
    })),
    progress: Object.fromEntries(
      input.progress.map((p) => [p.countryCode, p.snapshot]),
    ),
    progressUpdatedAt: Object.fromEntries(
      input.progress.map((p) => [p.countryCode, p.updatedAt.toISOString()]),
    ),
  };
}

export type AccountExport = ReturnType<typeof buildExport>;
