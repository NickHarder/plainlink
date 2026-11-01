/**
 * The user's site settings, kept in `storage.local` (ARCHITECTURE.md, AD-04): which sites are
 * turned off. Storage is a boundary, so whatever is read back is parsed, and only valid host
 * names survive, lower-cased, once each, and at most the cap of them (AD-09), before any rule is
 * written from them.
 */
import { z } from "zod";

/** The `storage.local` key the settings live under. */
export const siteSettingsStorageKey = "siteSettings";

/** The most hosts the settings may name; past it the popup refuses one more (AD-09). */
export const maximumHostsWithSettings = 1_000;

/** A host name as the browser's `requestDomains` takes it: labels of letters, digits and hyphens. */
const hostNamePattern =
  /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;

/** The stored shape, before the host names are checked one by one. */
const storedSiteSettingsSchema = z.strictObject({ disabledHosts: z.array(z.string()) });

/** The settings, as the background and the popup use them. */
export type SiteSettings = z.infer<typeof storedSiteSettingsSchema>;

/** No site turned off. */
export const defaultSiteSettings: SiteSettings = { disabledHosts: [] };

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
  return { disabledHosts: uniqueHosts };
}

/** Say whether a host, or a site it belongs to, is turned off, as `requestDomains` matches. */
export function isSiteOff(siteSettings: SiteSettings, host: string): boolean {
  return siteSettings.disabledHosts.some(
    (disabledHost) => host === disabledHost || host.endsWith(`.${disabledHost}`),
  );
}

/** The settings with one more site turned off; unchanged at the cap or for an invalid host. */
export function withSiteOff(siteSettings: SiteSettings, host: string): SiteSettings {
  const hostName = normalizedHostName(host);
  if (
    hostName === undefined ||
    siteSettings.disabledHosts.includes(hostName) ||
    siteSettings.disabledHosts.length >= maximumHostsWithSettings
  ) {
    return siteSettings;
  }
  return { disabledHosts: [...siteSettings.disabledHosts, hostName] };
}

/** The settings with a site turned back on. */
export function withSiteOn(siteSettings: SiteSettings, host: string): SiteSettings {
  const hostName = normalizedHostName(host) ?? host;
  return {
    disabledHosts: siteSettings.disabledHosts.filter((disabledHost) => disabledHost !== hostName),
  };
}
