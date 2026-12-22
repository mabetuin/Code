import { z } from "zod";
import { AGE_BANDS, RESIDENCE_COUNTRIES } from "@/domains/comptes/domain/age";
import {
  learnerSnapshotSchema,
  prefsSchema,
} from "@/domains/comptes/domain/sync";
import {
  REPORT_CATEGORIES,
  REPORT_STATUSES,
  reportInputSchema,
} from "@/domains/editorial/domain/reports";
import { adReportInputSchema } from "@/domains/publicite/domain/reports";
import { PILOT_COUNTRIES } from "@/domains/regles/domain/countries";
import { routing } from "@/i18n/routing";

/**
 * Every V1 route of the REST API, with its Zod schemas. The route handlers
 * validate with these schemas and /api/v1/openapi.json is generated from
 * them, so the documentation cannot drift from the code.
 */
export const localeSchema = z.enum(routing.locales);
export const profileSchema = z.object({
  residenceCountry: z.enum(RESIDENCE_COUNTRIES),
  ageBand: z.enum(AGE_BANDS),
});
const token = z.string().min(20).max(100);
const error = z.object({ error: z.string() });

export const emailRequest = z.object({
  email: z.email().max(254),
  locale: localeSchema,
});
export const linkCheckRequest = z.object({ token });
export const linkCheckResponse = z.object({
  state: z.enum(["valid", "expired", "used", "unknown"]),
  known: z.boolean(),
});
export const linkVerifyRequest = z.object({
  token,
  profile: profileSchema.optional(),
  locale: localeSchema,
});
export const signedInResponse = z.object({
  status: z.literal("signed_in"),
  created: z.boolean(),
  parentalConsent: z.enum(["not_required", "pending", "granted"]),
});

/** WebAuthn JSON, checked in depth by the WebAuthn library. */
const credentialJson = z.looseObject({
  id: z.string().max(1024),
  rawId: z.string().max(1024),
  type: z.literal("public-key"),
  response: z.record(z.string(), z.unknown()),
  clientExtensionResults: z.record(z.string(), z.unknown()),
});
export const registerOptionsRequest = z.object({
  /** Absent when adding a passkey to the signed-in account. */
  profile: profileSchema.optional(),
  locale: localeSchema,
});
export const ceremonyResponse = z.object({
  challengeId: z.uuid(),
  options: z.record(z.string(), z.unknown()),
});
export const ceremonyVerifyRequest = z.object({
  challengeId: z.uuid(),
  response: credentialJson,
});

export const accountResponse = z.object({
  email: z.string().nullable(),
  residenceCountry: z.string(),
  ageBand: z.enum(AGE_BANDS),
  parentalConsent: z.enum(["not_required", "pending", "granted"]),
  consentAge: z.number().int(),
  consentAgeSourced: z.boolean(),
  createdAt: z.string(),
  passkeys: z.array(
    z.object({
      id: z.uuid(),
      createdAt: z.string(),
      lastUsedAt: z.string().nullable(),
    }),
  ),
  consentRequestedAt: z.string().nullable(),
});
export const deleteAccountRequest = z.object({ confirm: z.literal(true) });

export const consentRequest = z.object({
  parentEmail: z.email().max(254),
  locale: localeSchema,
});
export const consentCheckRequest = z.object({ token });
export const consentCheckResponse = z.object({
  state: z.enum(["valid", "expired", "decided", "unknown"]),
  residenceCountry: z.string().optional(),
  age: z.number().int().optional(),
  requestedAt: z.string().optional(),
});
export const consentDecideRequest = z.object({
  token,
  decision: z.enum(["grant", "refuse"]),
});
export const consentDecideResponse = z.object({
  status: z.enum(["granted", "refused"]),
});

export const progressRequest = z.object({
  snapshot: learnerSnapshotSchema,
  prefs: prefsSchema.optional(),
});
export const progressResponse = z.object({
  snapshot: learnerSnapshotSchema,
  prefs: prefsSchema.nullable(),
});

const file = z.object({ url: z.string(), bytes: z.number().int() });
export const moduleResponse = z.object({
  id: z.string(),
  country: z.enum(PILOT_COUNTRIES),
  locale: localeSchema,
  /** Pages to keep for offline use, with their scripts, styles and images. */
  pages: z.array(z.string()),
  /** Other files: scene manifests and posters, sign images. */
  files: z.array(file),
  /** Scene videos, in both formats: the browser keeps the one it plays. */
  videos: z.array(z.object({ webm: file, mp4: file })),
});

export const reportRequest = reportInputSchema;
export const adReportRequest = adReportInputSchema;
export const reportCreatedResponse = z.object({
  /** Shown once: it is the only way to follow the report. */
  token,
});
export const reportStatusResponse = z.object({
  pagePath: z.string(),
  category: z.enum(REPORT_CATEGORIES),
  message: z.string(),
  status: z.enum(REPORT_STATUSES),
  answer: z.string().nullable(),
  answeredAt: z.string().nullable(),
  createdAt: z.string(),
});

type Endpoint = {
  method: "get" | "post" | "put" | "delete";
  path: string;
  summary: string;
  tag:
    | "Connexion"
    | "Compte"
    | "Accord parental"
    | "Progression"
    | "Hors ligne"
    | "Signalement"
    | "Publicité";
  auth?: boolean;
  params?: Record<string, z.ZodType>;
  query?: Record<string, z.ZodType>;
  body?: z.ZodType;
  responses: Record<number, { description: string; schema?: z.ZodType }>;
};

const rejected = { description: "Requête refusée", schema: error };
const unauthenticated = { description: "Aucune session", schema: error };

export const ENDPOINTS: readonly Endpoint[] = [
  {
    method: "post",
    path: "/api/v1/auth/email",
    tag: "Connexion",
    summary:
      "Envoie un lien de connexion (valable 15 minutes, 5 par heure et par adresse). Même réponse que l'adresse ait un compte ou non.",
    body: emailRequest,
    responses: {
      202: { description: "Lien envoyé" },
      400: rejected,
      429: { description: "Trop de liens demandés", schema: error },
    },
  },
  {
    method: "post",
    path: "/api/v1/auth/email/check",
    tag: "Connexion",
    summary: "Vérifie un lien sans l'utiliser",
    body: linkCheckRequest,
    responses: {
      200: { description: "État du lien", schema: linkCheckResponse },
    },
  },
  {
    method: "post",
    path: "/api/v1/auth/email/verify",
    tag: "Connexion",
    summary:
      "Utilise le lien et ouvre une session ; crée le compte avec le profil pour une nouvelle adresse",
    body: linkVerifyRequest,
    responses: {
      200: { description: "Session ouverte", schema: signedInResponse },
      400: { description: "Profil requis ou requête invalide", schema: error },
      410: {
        description: "Lien expiré, déjà utilisé ou inconnu",
        schema: error,
      },
    },
  },
  {
    method: "post",
    path: "/api/v1/auth/passkey/register/options",
    tag: "Connexion",
    summary:
      "Prépare la création d'une clé d'accès : nouveau compte (profil) ou compte connecté",
    body: registerOptionsRequest,
    responses: {
      200: { description: "Options WebAuthn", schema: ceremonyResponse },
      400: rejected,
      401: unauthenticated,
    },
  },
  {
    method: "post",
    path: "/api/v1/auth/passkey/register/verify",
    tag: "Connexion",
    summary: "Enregistre la clé d'accès et ouvre une session",
    body: ceremonyVerifyRequest,
    responses: {
      200: { description: "Session ouverte", schema: signedInResponse },
      400: rejected,
    },
  },
  {
    method: "post",
    path: "/api/v1/auth/passkey/login/options",
    tag: "Connexion",
    summary: "Prépare une connexion par clé d'accès",
    responses: {
      200: { description: "Options WebAuthn", schema: ceremonyResponse },
    },
  },
  {
    method: "post",
    path: "/api/v1/auth/passkey/login/verify",
    tag: "Connexion",
    summary: "Vérifie la clé d'accès et ouvre une session",
    body: ceremonyVerifyRequest,
    responses: {
      200: { description: "Session ouverte", schema: signedInResponse },
      400: rejected,
    },
  },
  {
    method: "post",
    path: "/api/v1/auth/logout",
    tag: "Connexion",
    summary: "Ferme la session",
    responses: { 204: { description: "Session fermée" } },
  },
  {
    method: "get",
    path: "/api/v1/account",
    tag: "Compte",
    auth: true,
    summary: "Profil du compte connecté",
    responses: {
      200: { description: "Compte", schema: accountResponse },
      401: unauthenticated,
    },
  },
  {
    method: "delete",
    path: "/api/v1/account",
    tag: "Compte",
    auth: true,
    summary: "Supprime le compte et toutes ses données, immédiatement (F15)",
    body: deleteAccountRequest,
    responses: {
      204: { description: "Compte supprimé" },
      400: rejected,
      401: unauthenticated,
    },
  },
  {
    method: "get",
    path: "/api/v1/account/export",
    tag: "Compte",
    auth: true,
    summary: "Toutes les données du compte en JSON (F15)",
    responses: {
      200: { description: "Fichier JSON à télécharger" },
      401: unauthenticated,
    },
  },
  {
    method: "delete",
    path: "/api/v1/account/passkeys/{id}",
    tag: "Compte",
    auth: true,
    summary:
      "Retire une clé d'accès ; refusé pour la dernière d'un compte sans adresse",
    params: { id: z.uuid() },
    responses: {
      204: { description: "Clé retirée" },
      401: unauthenticated,
      404: { description: "Clé inconnue", schema: error },
      409: { description: "Dernier moyen de connexion", schema: error },
    },
  },
  {
    method: "post",
    path: "/api/v1/account/parental-consent",
    tag: "Accord parental",
    auth: true,
    summary:
      "Envoie la demande d'accord au parent (lien valable 7 jours, 3 demandes par jour)",
    body: consentRequest,
    responses: {
      202: { description: "Demande envoyée" },
      400: rejected,
      401: unauthenticated,
      409: { description: "Aucun accord à demander", schema: error },
      429: { description: "Trop de demandes", schema: error },
    },
  },
  {
    method: "post",
    path: "/api/v1/parental-consent/check",
    tag: "Accord parental",
    summary: "Ce que voit le parent avant de décider",
    body: consentCheckRequest,
    responses: {
      200: { description: "Demande", schema: consentCheckResponse },
    },
  },
  {
    method: "post",
    path: "/api/v1/parental-consent/decide",
    tag: "Accord parental",
    summary:
      "Accepte (le compte s'ouvre) ou refuse (le compte et ses données sont supprimés)",
    body: consentDecideRequest,
    responses: {
      200: {
        description: "Décision enregistrée",
        schema: consentDecideResponse,
      },
      410: {
        description: "Lien expiré, déjà utilisé ou inconnu",
        schema: error,
      },
    },
  },
  {
    method: "put",
    path: "/api/v1/progress/{country}",
    tag: "Progression",
    auth: true,
    summary:
      "Fusionne la progression du navigateur avec celle du compte et renvoie le résultat",
    params: { country: z.enum(PILOT_COUNTRIES) },
    body: progressRequest,
    responses: {
      200: { description: "Progression fusionnée", schema: progressResponse },
      400: rejected,
      401: unauthenticated,
      403: { description: "Accord parental en attente", schema: error },
    },
  },
  {
    method: "get",
    path: "/api/v1/modules/{country}",
    tag: "Hors ligne",
    summary:
      "Liste des pages et fichiers d'un module à garder hors ligne (F08)",
    params: { country: z.enum(PILOT_COUNTRIES) },
    query: { locale: localeSchema },
    responses: {
      200: { description: "Module", schema: moduleResponse },
      400: rejected,
    },
  },
  {
    method: "post",
    path: "/api/v1/reports",
    tag: "Signalement",
    summary:
      "Signale une erreur sur une page, sans compte (F25). Renvoie le jeton de suivi, une seule fois. 5 par heure et par source.",
    body: reportRequest,
    responses: {
      201: { description: "Signalement reçu", schema: reportCreatedResponse },
      400: rejected,
      403: { description: "Origine refusée", schema: error },
      429: { description: "Trop de signalements", schema: error },
    },
  },
  {
    method: "get",
    path: "/api/v1/reports/{token}",
    tag: "Signalement",
    summary: "Suivi d'un signalement et réponse publique",
    params: { token },
    responses: {
      200: { description: "Signalement", schema: reportStatusResponse },
      404: { description: "Jeton inconnu", schema: error },
    },
  },
  {
    method: "post",
    path: "/api/v1/ad-reports",
    tag: "Publicité",
    summary:
      "Signale une annonce affichée sur une page (F41), sans compte. 5 par heure et par source.",
    body: adReportRequest,
    responses: {
      201: { description: "Signalement reçu" },
      400: rejected,
      403: { description: "Origine refusée", schema: error },
      429: { description: "Trop de signalements", schema: error },
    },
  },
  {
    method: "get",
    path: "/api/v1/openapi.json",
    tag: "Compte",
    summary: "Cette documentation",
    responses: { 200: { description: "Document OpenAPI 3.1" } },
  },
];
