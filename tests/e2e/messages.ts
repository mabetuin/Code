import de from "../../src/i18n/messages/de.json";
import en from "../../src/i18n/messages/en.json";
import es from "../../src/i18n/messages/es.json";
import fr from "../../src/i18n/messages/fr.json";
import it from "../../src/i18n/messages/it.json";
import nl from "../../src/i18n/messages/nl.json";

export const MESSAGES = { fr, en, de, es, it, nl } as const;
export type TestLocale = keyof typeof MESSAGES;
export const LOCALES = Object.keys(MESSAGES) as TestLocale[];
