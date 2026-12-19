/**
 * The user's preferences, kept apart from the per-site settings: pause cleaning everywhere, show
 * this tab's count on the toolbar button, and mark paid links on pages (Paid Link). The first two
 * are off by default, the marks on. Read back from `storage.local` through a schema, as every
 * boundary is.
 */
import * as z from "zod/mini";

/** The `storage.local` key the preferences live under. */
export const preferencesStorageKey = "preferences";

/** The `storage.local` key of the running total of links cleaned since install. */
export const lifetimeCleanedCountStorageKey = "lifetimeCleanedCount";

/** The stored shape. */
const storedPreferencesSchema = z.strictObject({
  isPaused: z.boolean(),
  showsCountOnButton: z.boolean(),
  // Optional: preferences stored before Paid Link lack it, and must keep their other values.
  marksPaidLinks: z.optional(z.boolean()),
});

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
 * @returns Valid preferences: the defaults when the stored value is not preferences.
 */
export function parsePreferences(storedValue: unknown): Preferences {
  const parseResult = storedPreferencesSchema.safeParse(storedValue);
  if (!parseResult.success) {
    return defaultPreferences;
  }
  return {
    isPaused: parseResult.data.isPaused,
    showsCountOnButton: parseResult.data.showsCountOnButton,
    marksPaidLinks: parseResult.data.marksPaidLinks ?? defaultPreferences.marksPaidLinks,
  };
}

/** A stored running total read back: a whole number of zero or more, else zero. */
export function parseLifetimeCount(storedValue: unknown): number {
  return typeof storedValue === "number" && Number.isSafeInteger(storedValue) && storedValue >= 0
    ? storedValue
    : 0;
}
