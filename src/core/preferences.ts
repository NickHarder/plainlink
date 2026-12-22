/**
 * The user's preferences, kept apart from the per-site settings: pause cleaning everywhere, show
 * this tab's count on the toolbar button, and mark paid links on pages (Paid Link). The first two
 * are off by default, the marks on. Read back from `storage.local` field by field, so one bad
 * value costs only itself.
 */
import { isPlainRecord } from "./stored-shapes.ts";

/** The `storage.local` key the preferences live under. */
export const preferencesStorageKey = "preferences";

/** The `storage.local` key of the running total of links cleaned since install. */
export const lifetimeCleanedCountStorageKey = "lifetimeCleanedCount";

/** The preferences, as the background, the content script and the popup use them. */
export interface Preferences {
  readonly isPaused: boolean;
  readonly showsCountOnButton: boolean;
  readonly marksPaidLinks: boolean;
}

/** Cleaning on, no count on the button, paid links marked. */
export const defaultPreferences: Preferences = {
  isPaused: false,
  showsCountOnButton: false,
  marksPaidLinks: true,
};

/**
 * Parse preferences read back from storage.
 *
 * @param storedValue - Whatever `storage.local` holds under the preferences key.
 * @returns Valid preferences: the default for each field that is missing or not a yes or no.
 */
export function parsePreferences(storedValue: unknown): Preferences {
  const storedFields = isPlainRecord(storedValue) ? storedValue : {};
  const fieldOrDefault = (fieldName: keyof Preferences): boolean => {
    const storedField = storedFields[fieldName];
    return typeof storedField === "boolean" ? storedField : defaultPreferences[fieldName];
  };
  return {
    isPaused: fieldOrDefault("isPaused"),
    showsCountOnButton: fieldOrDefault("showsCountOnButton"),
    marksPaidLinks: fieldOrDefault("marksPaidLinks"),
  };
}

/** A stored running total read back: a whole number of zero or more, else zero. */
export function parseLifetimeCount(storedValue: unknown): number {
  return typeof storedValue === "number" && Number.isSafeInteger(storedValue) && storedValue >= 0
    ? storedValue
    : 0;
}
