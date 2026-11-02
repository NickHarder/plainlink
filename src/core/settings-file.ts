/**
 * The settings file (UC-11): what "Export settings" saves and "Import settings" reads, so settings
 * move to another machine without any sync service. A file is untrusted input: it is parsed with
 * the same rules as storage, refused whole when it is not this kind of file, and the popup shows
 * what it would set before anything changes.
 */
import { parseSiteSettings, type SiteSettings } from "./settings.ts";

/** What marks a file as Link Cleaner's settings. */
const settingsFileFormat = "link-cleaner-settings";

/** The file version this code writes and reads. */
const settingsFileVersion = 1;

/** The result of reading a file: valid settings, or why not. */
export type SettingsFileResult =
  | { readonly isValid: true; readonly settings: SiteSettings }
  | { readonly isValid: false; readonly reason: string };

/**
 * Write the settings as the file's text.
 *
 * @param siteSettings - The settings to save.
 * @returns Indented JSON, with the format and version first.
 */
export function serializeSettingsFile(siteSettings: SiteSettings): string {
  return `${JSON.stringify(
    { format: settingsFileFormat, version: settingsFileVersion, settings: siteSettings },
    null,
    2,
  )}\n`;
}

/**
 * Read a settings file the user chose.
 *
 * @param fileText - The file's text.
 * @returns The valid settings in it, or the reason it is refused.
 */
export function parseSettingsFile(fileText: string): SettingsFileResult {
  const parsedJson: unknown = (() => {
    try {
      return JSON.parse(fileText);
    } catch {
      return undefined;
    }
  })();
  if (
    typeof parsedJson !== "object" ||
    parsedJson === null ||
    !("format" in parsedJson) ||
    parsedJson.format !== settingsFileFormat
  ) {
    return { isValid: false, reason: "This is not a Link Cleaner settings file." };
  }
  if (!("version" in parsedJson) || parsedJson.version !== settingsFileVersion) {
    return {
      isValid: false,
      reason: "This settings file is from another version of Link Cleaner.",
    };
  }
  const storedSettings = "settings" in parsedJson ? parsedJson.settings : undefined;
  if (typeof storedSettings !== "object" || storedSettings === null) {
    return { isValid: false, reason: "This settings file holds no settings." };
  }
  const withDefaults = { disabledHosts: [], ...storedSettings };
  return { isValid: true, settings: parseSiteSettings(withDefaults) };
}

/** A count with its noun, singular for one. */
function counted(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * What a set of settings holds, in words, for the popup to show before an import is applied.
 *
 * @param siteSettings - The settings an import would set.
 * @returns For example "1 site turned off, 0 sites with kept parameters, 2 parameters of your own".
 */
export function summaryOfSettings(siteSettings: SiteSettings): string {
  return [
    counted(siteSettings.disabledHosts.length, "site turned off", "sites turned off"),
    counted(
      Object.keys(siteSettings.keptParameters).length,
      "site with kept parameters",
      "sites with kept parameters",
    ),
    counted(
      siteSettings.customParameters.length,
      "parameter of your own",
      "parameters of your own",
    ),
  ].join(", ");
}
