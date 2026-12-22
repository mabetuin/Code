import { createTranslator } from "next-intl";
import de from "@/i18n/messages/de.json";
import en from "@/i18n/messages/en.json";
import es from "@/i18n/messages/es.json";
import fr from "@/i18n/messages/fr.json";
import it from "@/i18n/messages/it.json";
import nl from "@/i18n/messages/nl.json";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import type { Mail } from "./mailer";

/** E-mail texts, in the learner's interface language (namespace "email"). */
const MESSAGES = { de, en, es, fr, it, nl } satisfies Record<Locale, unknown>;

function translator(locale: string) {
  const l: Locale = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;
  return {
    locale: l,
    t: createTranslator({
      locale: l,
      messages: MESSAGES[l],
      namespace: "email",
    }),
  };
}

function regionName(code: string, locale: string): string {
  return (
    new Intl.DisplayNames([locale], { type: "region" }).of(
      code.toUpperCase(),
    ) ?? code.toUpperCase()
  );
}

export function signInMail(to: string, locale: string, url: string): Mail {
  const { t } = translator(locale);
  return {
    to,
    subject: t("linkSubject"),
    text: t("linkBody", { url }),
  };
}

export function parentalConsentMail(
  to: string,
  locale: string,
  input: { url: string; age: number; country: string },
): Mail {
  const { t, locale: l } = translator(locale);
  return {
    to,
    subject: t("consentSubject"),
    text: t("consentBody", {
      url: input.url,
      age: input.age,
      country: regionName(input.country, l),
    }),
  };
}

export function purgeNoticeMail(
  to: string,
  locale: string,
  input: { url: string; deleteAfter: Date },
): Mail {
  const { t, locale: l } = translator(locale);
  const date = new Intl.DateTimeFormat(l, {
    dateStyle: "long",
    timeZone: "Europe/Paris",
  }).format(input.deleteAfter);
  return {
    to,
    subject: t("purgeSubject"),
    text: t("purgeBody", { url: input.url, date }),
  };
}
