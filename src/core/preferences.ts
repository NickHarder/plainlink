/**
 * The user's preferences, kept apart from the per-site settings: pause cleaning everywhere, and
 * show this tab's count on the toolbar button. Both are off by default. Read back from
 * `storage.local` through a schema, as every boundary is.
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
});

/** The preferences, as the background, the content script and the popup use them. */
export type Preferences = z.infer<typeof storedPreferencesSchema>;

/** Cleaning on, no count on the button. */
/**
 * Not paused, and the tab's count shown on the toolbar icon, so a new user sees Plainlink work
 * without opening it (the fresh-eyes review of 2026-12-13).
 */
export const defaultPreferences: Preferences = { isPaused: false, showsCountOnButton: true };

/**
 * Parse preferences read back from storage.
 *
 * @param storedValue - Whatever `storage.local` holds under the preferences key.
 * @returns Valid preferences: the defaults when the stored value is not preferences.
 */
export function parsePreferences(storedValue: unknown): Preferences {
  const parseResult = storedPreferencesSchema.safeParse(storedValue);
  return parseResult.success ? parseResult.data : defaultPreferences;
}

/** A stored running total read back: a whole number of zero or more, else zero. */
export function parseLifetimeCount(storedValue: unknown): number {
  return typeof storedValue === "number" && Number.isSafeInteger(storedValue) && storedValue >= 0
    ? storedValue
    : 0;
}
