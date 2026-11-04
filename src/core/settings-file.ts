/**
 * The settings file (UC-11): what "Export settings" saves and "Import settings" reads, so settings
 * move to another machine without any sync service. A file is untrusted input: it is parsed with
 * the same rules as storage, refused whole when it is not this kind of file or holds anything the
 * settings would not keep exactly (UC-11, P-06: an import never silently drops or alters a
 * setting), and the popup names everything it would set before anything changes.
 */
import { translate } from "../i18n/messages.ts";
import {
  normalizedHostName,
  parseSiteSettings,
  type SiteSettings,
  storedSiteSettingsSchema,
} from "./settings.ts";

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
    return { isValid: false, reason: translate("fileNotSettings") };
  }
  if (!("version" in parsedJson) || parsedJson.version !== settingsFileVersion) {
    return {
      isValid: false,
      reason: translate("fileOtherVersion"),
    };
  }
  const storedSettings = "settings" in parsedJson ? parsedJson.settings : undefined;
  if (
    typeof storedSettings !== "object" ||
    storedSettings === null ||
    Array.isArray(storedSettings)
  ) {
    return { isValid: false, reason: translate("fileNoSettings") };
  }
  const strictResult = storedSiteSettingsSchema.safeParse({ disabledHosts: [], ...storedSettings });
  if (!strictResult.success) {
    return {
      isValid: false,
      reason: translate("fileUnknownContent"),
    };
  }
  const settings = parseSiteSettings(strictResult.data);
  if (!keepsEveryEntry(strictResult.data, settings)) {
    return {
      isValid: false,
      reason: translate("fileWouldDrop"),
    };
  }
  return { isValid: true, settings };
}

/** The distinct entries a stored shape names: hosts lower-cased, names as written. */
function entryCountsOf(storedShape: {
  readonly disabledHosts: readonly string[];
  readonly keptParameters: Readonly<Record<string, readonly string[]>>;
  readonly customParameters: readonly string[];
}): readonly number[] {
  const lowerCased = (host: string): string => host.trim().toLowerCase();
  const keptPairs = new Set(
    Object.entries(storedShape.keptParameters).flatMap(([host, names]) =>
      names.map((name) => `${lowerCased(host)} ${name}`),
    ),
  );
  return [
    new Set(storedShape.disabledHosts.map(lowerCased)).size,
    keptPairs.size,
    new Set(storedShape.customParameters).size,
  ];
}

/** Whether parsing kept every distinct entry the file named, so nothing was dropped quietly. */
function keepsEveryEntry(
  storedShape: Parameters<typeof entryCountsOf>[0],
  settings: SiteSettings,
): boolean {
  const everyHostValid = [
    ...storedShape.disabledHosts,
    ...Object.keys(storedShape.keptParameters),
  ].every((host) => normalizedHostName(host) !== undefined);
  const storedCounts = entryCountsOf(storedShape);
  const keptCounts = entryCountsOf(settings);
  return everyHostValid && storedCounts.every((count, index) => count === keptCounts[index]);
}

/**
 * Everything a set of settings holds, named, for the popup to show before an import is applied,
 * so a file that turns cleaning off somewhere cannot do it unseen (UC-11).
 *
 * @param siteSettings - The settings an import would set.
 * @returns For example "turned off on a.example; si kept on www.youtube.com; x removed everywhere".
 */
export function summaryOfSettings(siteSettings: SiteSettings): string {
  const sitesOff =
    siteSettings.disabledHosts.length === 0
      ? translate("summaryNoSiteOff")
      : translate("summarySitesOff", siteSettings.disabledHosts.join(", "));
  const keptEntries = Object.entries(siteSettings.keptParameters);
  const kept =
    keptEntries.length === 0
      ? translate("summaryNoKept")
      : keptEntries
          .map(([host, names]) => translate("summaryKept", names.join(", "), host))
          .join("; ");
  const ownNames =
    siteSettings.customParameters.length === 0
      ? translate("summaryNoOwn")
      : translate("summaryOwn", siteSettings.customParameters.join(", "));
  return [sitesOff, kept, ownNames].join("; ");
}
