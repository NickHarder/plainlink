/**
 * The user's site settings, kept in `storage.local` (ARCHITECTURE.md, AD-04): which sites are
 * turned off, which parameter names are kept on which site, and the names the user added to the
 * list to remove everywhere. Storage is a boundary, so whatever is read back is parsed, and only valid host
 * names survive, lower-cased, once each, and at most the cap of them (AD-09), before any rule is
 * written from them. The shape is checked by hand, not by a schema library: this module runs in
 * the content script in every frame of every page, where the library was most of the script
 * (ARCHITECTURE.md, DV-21).
 */

import { isListOfStrings, isPlainRecord } from "./stored-shapes.ts";

/** The `storage.local` key the settings live under. */
export const siteSettingsStorageKey = "siteSettings";

/** The most hosts the settings may name; past it the popup refuses one more (AD-09). */
export const maximumHostsWithSettings = 1_000;

/**
 * A host name as the browser's `requestDomains` takes it: labels of letters, digits, hyphens and,
 * as some real sites have, underscores.
 */
const hostNamePattern =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9_-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9_-]{0,61}[a-z0-9])?)*$/;

/**
 * An exact parameter name, at most 100 characters: the ones the browser's rules match as written. It
 * percent-encodes any other character of a rule's name, `[` or `%` say, and then matches nothing.
 */
export const parameterNamePattern = /^[\w.~!'()-]{1,100}$/;

/** The settings, as the background and the popup use them. */
export interface SiteSettings {
  readonly disabledHosts: readonly string[];
  readonly keptParameters: Readonly<Record<string, readonly string[]>>;
  readonly customParameters: readonly string[];
}

/** The fields the settings may hold; anything else means the value is not settings. */
const settingsFieldNames: ReadonlySet<string> = new Set([
  "disabledHosts",
  "keptParameters",
  "customParameters",
]);

/**
 * Read a value as the stored shape, before its host and parameter names are checked one by one.
 *
 * @param storedValue - Any value, from storage or a file.
 * @returns The shape, or `undefined` for a wrong type anywhere or a field it does not know.
 */
export function storedSettingsShapeOf(storedValue: unknown): SiteSettings | undefined {
  if (
    !isPlainRecord(storedValue) ||
    !Object.keys(storedValue).every((fieldName) => settingsFieldNames.has(fieldName))
  ) {
    return undefined;
  }
  const { disabledHosts, keptParameters = {}, customParameters = [] } = storedValue;
  if (
    !isListOfStrings(disabledHosts) ||
    !isListOfStrings(customParameters) ||
    !isPlainRecord(keptParameters)
  ) {
    return undefined;
  }
  const keptEntries = Object.entries(keptParameters).filter(
    (keptEntry): keptEntry is [string, readonly string[]] => isListOfStrings(keptEntry[1]),
  );
  return keptEntries.length === Object.keys(keptParameters).length
    ? { disabledHosts, keptParameters: Object.fromEntries(keptEntries), customParameters }
    : undefined;
}

/** The most parameter names a user may add to the list (UC-07). */
export const maximumCustomParameters = 200;

/**
 * Names too common to remove on every site: each carries function somewhere (an id, a search, a
 * branch, an OAuth answer, a video), so a user adding one would break pages everywhere. They can
 * still be removed on one site by a host rule in the data.
 */
export const namesTooCommonToRemoveEverywhere: ReadonlySet<string> = new Set([
  "id",
  "q",
  "s",
  "t",
  "v",
  "ref",
  "code",
  "state",
  "page",
  "start",
  "lang",
  "token",
]);

/** Say whether a name may be added to the list the user keeps. */
function isAcceptableCustomName(parameterName: string): boolean {
  return (
    parameterNamePattern.test(parameterName) && !namesTooCommonToRemoveEverywhere.has(parameterName)
  );
}

/** No site turned off. */
export const defaultSiteSettings: SiteSettings = {
  disabledHosts: [],
  keptParameters: {},
  customParameters: [],
};

/** A host name lower-cased, or `undefined` when it is not one. */
export function normalizedHostName(candidateHost: string): string | undefined {
  const lowerCasedHost = candidateHost.trim().toLowerCase();
  return hostNamePattern.test(lowerCasedHost) ? lowerCasedHost : undefined;
}

/**
 * Parse settings read back from storage.
 *
 * @param storedValue - Whatever `storage.local` holds under the settings key.
 * @returns Valid settings: the defaults when the stored value is not settings at all.
 */
export function parseSiteSettings(storedValue: unknown): SiteSettings {
  const storedShape = storedSettingsShapeOf(storedValue);
  if (storedShape === undefined) {
    return defaultSiteSettings;
  }
  const validHosts = storedShape.disabledHosts
    .map(normalizedHostName)
    .filter((hostName) => hostName !== undefined);
  const uniqueHosts = [...new Set(validHosts)].slice(0, maximumHostsWithSettings);
  // A map, not an object: a host may be named as an object's own members are, "constructor" say.
  const keptNamesByHost = new Map<string, readonly string[]>();
  for (const [storedHost, storedNames] of Object.entries(storedShape.keptParameters)) {
    const hostName = normalizedHostName(storedHost);
    const validNames = [...new Set(storedNames.filter((name) => parameterNamePattern.test(name)))];
    const hostCount = new Set([...uniqueHosts, ...keptNamesByHost.keys()]).size;
    const isNewHost = hostName !== undefined && !uniqueHosts.includes(hostName);
    if (hostName === undefined || validNames.length === 0) {
      continue;
    }
    if (isNewHost && hostCount >= maximumHostsWithSettings) {
      continue;
    }
    keptNamesByHost.set(hostName, [
      ...new Set([...(keptNamesByHost.get(hostName) ?? []), ...validNames]),
    ]);
  }
  const customParameters = [
    ...new Set(storedShape.customParameters.filter(isAcceptableCustomName)),
  ].slice(0, maximumCustomParameters);
  return {
    disabledHosts: uniqueHosts,
    keptParameters: Object.fromEntries(keptNamesByHost),
    customParameters,
  };
}

/** The settings with one more name removed everywhere; unchanged for a refused name or past the cap. */
export function withCustomParameterAdded(
  siteSettings: SiteSettings,
  parameterName: string,
): SiteSettings {
  const trimmedName = parameterName.trim();
  if (
    !isAcceptableCustomName(trimmedName) ||
    siteSettings.customParameters.includes(trimmedName) ||
    siteSettings.customParameters.length >= maximumCustomParameters
  ) {
    return siteSettings;
  }
  return { ...siteSettings, customParameters: [...siteSettings.customParameters, trimmedName] };
}

/** The settings with a name of the user's own no longer removed. */
export function withCustomParameterRemoved(
  siteSettings: SiteSettings,
  parameterName: string,
): SiteSettings {
  return {
    ...siteSettings,
    customParameters: siteSettings.customParameters.filter(
      (customName) => customName !== parameterName,
    ),
  };
}

/** Every host the settings name, turned off or with a kept name, each once. */
export function hostsWithSettings(siteSettings: SiteSettings): string[] {
  return [...new Set([...siteSettings.disabledHosts, ...Object.keys(siteSettings.keptParameters)])];
}

/** Say whether a hostname is a site or one of its subdomains, as `requestDomains` matches. */
export function isOnSite(hostname: string, siteHost: string): boolean {
  return hostname === siteHost || hostname.endsWith(`.${siteHost}`);
}

/**
 * The site a hostname belongs to as a person names it: without a leading `www.`, so turning off
 * `www.shop.example` also covers `checkout.shop.example`, where a site is as likely to break.
 */
export function siteNameOf(hostname: string): string {
  const withoutWww = hostname.replace(/^www\./, "");
  return withoutWww.includes(".") ? withoutWww : hostname;
}

/** The names kept on exactly this host, not on a site it belongs to. */
function namesKeptExactlyOn(siteSettings: SiteSettings, hostName: string): readonly string[] {
  return Object.hasOwn(siteSettings.keptParameters, hostName)
    ? (siteSettings.keptParameters[hostName] ?? [])
    : [];
}

/** The names kept on a host: those kept on it and on every site it belongs to. */
export function keptParameterNamesOn(siteSettings: SiteSettings, hostname: string): string[] {
  const keptNames = Object.entries(siteSettings.keptParameters)
    .filter(([keptHost]) => isOnSite(hostname, keptHost))
    .flatMap(([, names]) => names);
  return [...new Set(keptNames)];
}

/**
 * The settings with one name kept on one site; unchanged for an invalid host or name, a name
 * already kept there, or a new host past the cap (AD-09).
 */
export function withParameterKept(
  siteSettings: SiteSettings,
  host: string,
  parameterName: string,
): SiteSettings {
  const hostName = normalizedHostName(host);
  if (hostName === undefined || !parameterNamePattern.test(parameterName)) {
    return siteSettings;
  }
  const namesKeptOnHost = namesKeptExactlyOn(siteSettings, hostName);
  const isNewHost = !hostsWithSettings(siteSettings).includes(hostName);
  if (
    namesKeptOnHost.includes(parameterName) ||
    (isNewHost && hostsWithSettings(siteSettings).length >= maximumHostsWithSettings)
  ) {
    return siteSettings;
  }
  return {
    ...siteSettings,
    keptParameters: {
      ...siteSettings.keptParameters,
      [hostName]: [...namesKeptOnHost, parameterName],
    },
  };
}

/** The settings with a kept name dropped from a site; a site with none left is removed. */
export function withParameterDropped(
  siteSettings: SiteSettings,
  host: string,
  parameterName: string,
): SiteSettings {
  const hostName = normalizedHostName(host) ?? host;
  const remainingNames = namesKeptExactlyOn(siteSettings, hostName).filter(
    (keptName) => keptName !== parameterName,
  );
  const otherHostsEntries = Object.entries(siteSettings.keptParameters).filter(
    ([keptHost]) => keptHost !== hostName,
  );
  const keptParameters = Object.fromEntries(
    remainingNames.length === 0
      ? otherHostsEntries
      : [...otherHostsEntries, [hostName, remainingNames]],
  );
  return { ...siteSettings, keptParameters };
}

/** The settings with a name no longer kept on a host, whichever of its sites it was kept on. */
export function withParameterDroppedOnSite(
  siteSettings: SiteSettings,
  hostname: string,
  parameterName: string,
): SiteSettings {
  return Object.keys(siteSettings.keptParameters)
    .filter((keptHost) => isOnSite(hostname, keptHost))
    .reduce(
      (settingsSoFar, keptHost) => withParameterDropped(settingsSoFar, keptHost, parameterName),
      siteSettings,
    );
}

/** Say whether a host, or a site it belongs to, is turned off, as `requestDomains` matches. */
export function isSiteOff(siteSettings: SiteSettings, host: string): boolean {
  return siteSettings.disabledHosts.some((disabledHost) => isOnSite(host, disabledHost));
}

/** The settings with one more site turned off; unchanged at the cap or for an invalid host. */
export function withSiteOff(siteSettings: SiteSettings, host: string): SiteSettings {
  const hostName = normalizedHostName(host);
  const isNewHost = hostName !== undefined && !hostsWithSettings(siteSettings).includes(hostName);
  if (
    hostName === undefined ||
    siteSettings.disabledHosts.includes(hostName) ||
    (isNewHost && hostsWithSettings(siteSettings).length >= maximumHostsWithSettings)
  ) {
    return siteSettings;
  }
  return { ...siteSettings, disabledHosts: [...siteSettings.disabledHosts, hostName] };
}

/** The sites turned off that make a host off: the host itself, or a site it belongs to. */
export function sitesMakingHostOff(siteSettings: SiteSettings, host: string): string[] {
  return siteSettings.disabledHosts.filter((disabledHost) => isOnSite(host, disabledHost));
}

/**
 * The settings with a host turned back on: every site that made it off is turned on, so the
 * switch works from a subdomain of a site turned off as well.
 */
export function withSiteOn(siteSettings: SiteSettings, host: string): SiteSettings {
  const hostName = normalizedHostName(host) ?? host;
  const sitesToTurnOn = new Set(sitesMakingHostOff(siteSettings, hostName));
  return {
    ...siteSettings,
    disabledHosts: siteSettings.disabledHosts.filter(
      (disabledHost) => !sitesToTurnOn.has(disabledHost),
    ),
  };
}
