/** The translations: every language has every message, with the same substitutions, none empty. */
import { describe, expect, it } from "vitest";
import { localeFilesFor } from "../src/i18n/locale-files.ts";
import {
  englishMessages,
  fillSubstitutions,
  type MessageKey,
  translatedMessages,
} from "../src/i18n/messages.ts";

/** The `$n` substitutions a message uses, sorted. */
function substitutionsIn(message: string): string[] {
  return [...message.matchAll(/\$(\d)/g)].map((match) => match[0]).sort();
}

describe("the translations", () => {
  const messageKeys = Object.keys(englishMessages) as MessageKey[];

  it.each(Object.entries(translatedMessages))(
    "[GR-01] %s has every English message, with the same substitutions",
    (_language, messages) => {
      for (const messageKey of messageKeys) {
        const translated = messages[messageKey];
        expect(translated.trim(), messageKey).not.toBe("");
        expect(substitutionsIn(translated), messageKey).toEqual(
          substitutionsIn(englishMessages[messageKey].message),
        );
      }
    },
  );

  it("[GR-01] uses only keys the browsers accept", () => {
    for (const messageKey of messageKeys) {
      expect(messageKey).toMatch(/^[A-Za-z0-9_]+$/);
    }
  });

  it("[GR-01] fills $1 and $2 from the substitutions", () => {
    expect(fillSubstitutions("Keep $1 on $2", ["si", "www.youtube.com"])).toBe(
      "Keep si on www.youtube.com",
    );
  });

  it("[GR-01] writes each message's $n as a named placeholder, as both browsers read them", () => {
    const englishFile = localeFilesFor("en").en;
    expect(englishFile?.allowOnSite).toEqual({
      message: "Give access to $ARG1$",
      description: englishMessages.allowOnSite.description,
      placeholders: { arg1: { content: "$1" } },
    });
    expect(Object.keys(localeFilesFor("en"))).toEqual(["en", "es", "de", "fr"]);
  });
});
