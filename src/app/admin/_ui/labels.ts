import type { ContentKind } from "@/domains/contenus/domain/bodies";
import { COMMON_SCOPE, SCOPES } from "@/domains/editorial/domain/roles";

const regions = new Intl.DisplayNames(["fr"], { type: "region" });
const languages = new Intl.DisplayNames(["fr"], { type: "language" });

export function scopeLabel(scope: string): string {
  if (scope === COMMON_SCOPE) return "Tronc commun";
  return regions.of(scope.toUpperCase()) ?? scope;
}

export function localeLabel(locale: string): string {
  const name = languages.of(locale) ?? locale;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export const SCOPE_OPTIONS = SCOPES.map((s) => ({
  value: s,
  label: scopeLabel(s),
}));

export const KIND_LABELS: Record<ContentKind, string> = {
  lesson: "Leçon",
  travel_sheet: "Fiche voyageur",
  sign: "Panneau",
  question: "Question",
  scene: "Scène",
};

const dateTime = new Intl.DateTimeFormat("fr", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Paris",
});
const dateOnly = new Intl.DateTimeFormat("fr", {
  dateStyle: "long",
  timeZone: "UTC",
});

export const formatDateTime = (d: Date) => dateTime.format(d);
export const formatDate = (iso: string) =>
  dateOnly.format(new Date(`${iso}T00:00:00Z`));

const FIELD_NAMES: Record<string, string> = {
  title: "Titre",
  summary: "Résumé",
  heading: "titre",
  paragraphs: "paragraphe",
  alt: "texte de l'image",
  illustration: "",
  sections: "Section",
  stem: "Énoncé",
  choices: "Réponse",
  text: "",
  explanation: "Explication",
  statement: "Affirmation",
  situation: "Situation",
  question: "Question",
  consequences: "Conséquence",
  intro: "Introduction",
  tips: "Conseil",
  authority: "Autorité",
  name: "Nom",
  meaning: "Signification",
  keywords: "Mot-clé",
};

/** "sections.0.paragraphs.1" → "Section 1, paragraphe 2". */
export function fieldLabel(path: string): string {
  const words: string[] = [];
  for (const part of path.split(".")) {
    if (/^\d+$/.test(part)) {
      words[words.length - 1] =
        `${words[words.length - 1] ?? ""} ${Number(part) + 1}`;
    } else if (part in FIELD_NAMES) {
      if (FIELD_NAMES[part]) words.push(FIELD_NAMES[part] as string);
    } else {
      words[words.length - 1] = `${words[words.length - 1] ?? ""} « ${part} »`;
    }
  }
  return words.join(", ");
}

/** Messages shown after an action (?ok=… or ?err=…). */
export const NOTICES: Record<string, string> = {
  "ok.ads_on": "Publicité activée : elle s'applique dès la page suivante.",
  "ok.ads_off": "Toute la publicité est coupée, dès la page suivante.",
  "ok.ads_settings": "Réglages de la publicité enregistrés.",
  "ok.placement": "Emplacement enregistré.",
  "ok.placement_deleted": "Emplacement supprimé.",
  "err.invalid_placement":
    "Emplacement refusé : page sans publicité, emplacement en trop ou bloc d'annonces invalide (10 chiffres).",
  "ok.submit": "Version envoyée en relecture.",
  "ok.approve": "Version validée.",
  "ok.review":
    "Traduction relue : l'expert du pays doit maintenant la valider.",
  "ok.reject": "Version renvoyée en brouillon.",
  "ok.publish": "Version publiée.",
  "ok.archive": "Version retirée de la publication.",
  "ok.edit": "Nouvelle version enregistrée en brouillon.",
  "ok.restore": "Ancienne version restaurée en nouveau brouillon.",
  "ok.schedule": "Changement programmé en brouillon.",
  "ok.validate": "Version de la règle validée.",
  "ok.retire": "Version de la règle retirée.",
  "ok.grant": "Rôle attribué.",
  "ok.revoke": "Rôle retiré.",
  "ok.answer":
    "Réponse enregistrée : la personne la voit avec son lien de suivi.",
  "err.forbidden":
    "Votre rôle ne permet pas cette action pour ce pays ou cette langue.",
  "err.invalid_transition":
    "Cette action ne s'applique pas à une version dans cet état.",
  "err.own_work": "Une autre personne doit valider ce que vous avez écrit.",
  "err.stale":
    "Le texte source a changé : la traduction doit d'abord être mise à jour.",
  "err.source_not_published":
    "Le texte source doit être publié avant sa traduction.",
  "err.no_value": "Une règle sans valeur sourcée ne peut pas être validée.",
  "err.not_latest":
    "Seule la dernière version d'une langue avance dans le circuit ; restaurez d'abord l'ancienne.",
  "err.unknown": "Élément introuvable.",
  "err.invalid": "Formulaire incomplet ou invalide.",
  "err.invalid_body": "Texte refusé : chaque champ doit être rempli.",
  "err.rules_changed":
    "Les règles citées ({{rule:…}}) doivent rester celles du texte source.",
  "err.unchanged": "Aucun changement : aucune version n'a été créée.",
  "err.no_source": "Ce contenu n'a pas de texte source.",
  "err.schedule": "Changement refusé.",
  "err.unknown_account":
    "Aucun compte n'utilise cette adresse : la personne doit d'abord créer son compte.",
  "err.duplicate": "Cette personne a déjà ce rôle.",
  "err.last_admin": "Le dernier administrateur ne peut pas être retiré.",
  "err.answer_required":
    "Une réponse publique est nécessaire pour clore le signalement.",
  "err.country_required": "Choisissez un pays ou le tronc commun pour ce rôle.",
  "err.locale_required": "Choisissez une langue pour ce rôle.",
  "err.country_not_allowed": "Ce rôle ne se limite pas à un pays.",
  "err.locale_not_allowed": "Ce rôle ne se limite pas à une langue.",
  "err.unknown_country": "Pays inconnu.",
  "err.unknown_locale": "Langue inconnue.",
};
