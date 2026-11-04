/**
 * The browsers' locale files, built from src/i18n/messages.ts: one `messages.json` per language,
 * with each `$n` written as a named placeholder, the form Chrome and Firefox both read.
 */
import { englishMessages, type MessageKey, translatedMessages } from "./messages.ts";

/** One message as `messages.json` holds it. */
interface LocaleMessage {
  readonly message: string;
  readonly description: string;
  readonly placeholders?: Readonly<Record<string, { readonly content: string }>>;
}

/** One language's `messages.json`. */
type LocaleFile = Readonly<Record<string, LocaleMessage>>;

/** A message with each `$n` as `$ARGn$`, and the placeholders that map them back. */
function withNamedPlaceholders(message: string, description: string): LocaleMessage {
  const positions = [...new Set([...message.matchAll(/\$(\d)/g)].map((match) => match[1] ?? ""))];
  if (positions.length === 0) {
    return { message, description };
  }
  const namedMessage = message.replaceAll(
    /\$(\d)/g,
    (_hole, position: string) => `$ARG${position}$`,
  );
  const placeholders = Object.fromEntries(
    positions.map((position) => [`arg${position}`, { content: `$${position}` }]),
  );
  return { message: namedMessage, description, placeholders };
}

/**
 * Every language's locale file, the default language first.
 *
 * @param defaultLanguage - The manifest's `default_locale`.
 * @returns The files, by language code.
 */
export function localeFilesFor(defaultLanguage: string): Readonly<Record<string, LocaleFile>> {
  const messageKeys = Object.keys(englishMessages) as MessageKey[];
  const englishFile = Object.fromEntries(
    messageKeys.map((messageKey) => [
      messageKey,
      withNamedPlaceholders(
        englishMessages[messageKey].message,
        englishMessages[messageKey].description,
      ),
    ]),
  );
  const translatedFiles = Object.entries(translatedMessages).map(([language, messages]) => [
    language,
    Object.fromEntries(
      messageKeys.map((messageKey) => [
        messageKey,
        withNamedPlaceholders(messages[messageKey], englishMessages[messageKey].description),
      ]),
    ),
  ]);
  return Object.fromEntries([[defaultLanguage, englishFile], ...translatedFiles]);
}
