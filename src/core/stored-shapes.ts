/**
 * The two checks every stored value goes through before anything reads it: small enough to run in
 * the content script on every page.
 */

/** Whether a value is an object with named fields: not null, not a list. */
export function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether a value is a list holding only strings. */
export function isListOfStrings(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}
