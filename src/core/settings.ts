/**
 * The user's site settings, kept in `storage.local` (ARCHITECTURE.md, AD-04): which sites are
 * turned off, which parameter names are kept on which site, and the names the user added to the
 * list to remove everywhere. Storage is a boundary, so whatever is read back is parsed, and only valid host
 * names survive, lower-cased, once each, and at most the cap of them (AD-09), before any rule is
 * written from them. It uses `zod/mini`, which bundles only what it uses: this module runs in the
 * content script on every page.
 */
import * as z from "zod/mini";

/** The `storage.local` key the settings live under. */
export const siteSettingsStorageKey = "siteSettings";

/** The most hosts the settings may name; past it the popup refuses one more (AD-09). */
export const maximumHostsWithSettings = 1_000;

/** A host name as the browser's `requestDomains` takes it: labels of letters, digits and hyphens. */
const hostNamePattern =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;

/** An exact parameter name: no space, no `&`, `=`, `#`, `?` or `*`, at most 100 characters. */
const parameterNamePattern = /^[^\s&=#?*]{1,100}$/;

/** The stored shape, before the host and parameter names are checked one by one. */
export const storedSiteSettingsSchema = z.strictObject({
  disabledHosts: z.array(z.string()),
  keptParameters: z._default(z.record(z.string(), z.array(z.string())), {}),
  customParameters: z._default(z.array(z.string()), []),
});

/** The most parameter names a user may add to the list (UC-07). */
export const maximumCustomParameters = 200;

/**
 * Names too common to remove on every site: each carries function somewhere (an id, a search, a
 * branch, an OAuth answer, a video), so a user adding one would break pages everywhere. They can
 * still be removed on one site by a host rule in the data.
 */
const namesTooCommonToRemoveEverywhere: ReadonlySet<string> = new Set([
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

/**
 * Why a name cannot be added to the user's own list, in words for the popup, or `undefined` when
 * it can (UC-07: a refusal is always said, never silent).
 *
 * @param siteSettings - The current settings.
 * @param parameterName - The name as typed.
 * @param ruleData - The rule data, whose global names are already removed everywhere.
 * @returns The reason, or `undefined`.
 */
export function customNameRefusal(
  siteSettings: SiteSettings,
  parameterName: string,
  ruleData: { readonly globalParameters: readonly { readonly name: string }[] },
): string | undefined {
  const trimmedName = parameterName.trim();
  if (trimmedName === "") {
    return "Type a parameter name first.";
  }
  if (!parameterNamePattern.test(trimmedName)) {
    return `${trimmedName} is not a parameter name: no spaces, &, =, #, ? or *.`;
  }
  if (namesTooCommonToRemoveEverywhere.has(trimmedName)) {
    return `${trimmedName} is used by many sites to work, so it cannot be removed everywhere.`;
  }
  if (ruleData.globalParameters.some((parameter) => parameter.name === trimmedName)) {
    return `${trimmedName} is already removed everywhere.`;
  }
  if (siteSettings.customParameters.includes(trimmedName)) {
    return `${trimmedName} is already on your list.`;
  }
  if (siteSettings.customParameters.length >= maximumCustomParameters) {
    return `Your list is full at ${maximumCustomParameters} names; remove one first.`;
  }
  return undefined;
}

/** Say whether a name may be added to the list the user keeps. */
function isAcceptableCustomName(parameterName: string): boolean {
  return (
    parameterNamePattern.test(parameterName) && !namesTooCommonToRemoveEverywhere.has(parameterName)
  );
}

/** The settings, as the background and the popup use them. */
export type SiteSettings = z.infer<typeof storedSiteSettingsSchema>;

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
  const parseResult = storedSiteSettingsSchema.safeParse(storedValue);
  if (!parseResult.success) {
    return defaultSiteSettings;
  }
  const validHosts = parseResult.data.disabledHosts
    .map(normalizedHostName)
    .filter((hostName) => hostName !== undefined);
  const uniqueHosts = [...new Set(validHosts)].slice(0, maximumHostsWithSettings);
  const keptParameters: Record<string, string[]> = {};
  for (const [storedHost, storedNames] of Object.entries(parseResult.data.keptParameters)) {
    const hostName = normalizedHostName(storedHost);
    const validNames = [...new Set(storedNames.filter((name) => parameterNamePattern.test(name)))];
    const hostCount = new Set([...uniqueHosts, ...Object.keys(keptParameters)]).size;
    const isNewHost = hostName !== undefined && !uniqueHosts.includes(hostName);
    if (hostName === undefined || validNames.length === 0) {
      continue;
    }
    if (isNewHost && hostCount >= maximumHostsWithSettings) {
      continue;
    }
    keptParameters[hostName] = [...new Set([...(keptParameters[hostName] ?? []), ...validNames])];
  }
  const customParameters = [
    ...new Set(parseResult.data.customParameters.filter(isAcceptableCustomName)),
  ].slice(0, maximumCustomParameters);
  return { disabledHosts: uniqueHosts, keptParameters, customParameters };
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
  const namesKeptOnHost = siteSettings.keptParameters[hostName] ?? [];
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
  const remainingNames = (siteSettings.keptParameters[hostName] ?? []).filter(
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
