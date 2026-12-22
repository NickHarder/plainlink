/**
 * Unwrapping redirect wrappers: decode the destination a wrapper carries, through a wrapper inside
 * a wrapper too, and refuse anything that is not an absolute `http:` or `https:` URL. A refusal leaves the link as
 * the page wrote it, so a page can never turn a wrapper into script (docs/audit/security.md,
 * SEC-01).
 */
import { type RedirectWrapper, redirectWrappers, type TargetEncoding } from "../rules/wrappers.ts";

/** How an unwrap treats the user's sites turned off. */
export interface UnwrapOptions {
  /**
   * True for the content script: a destination on a site turned off is reached without its
   * wrapper but left uncleaned, as the browser's allow rule leaves it. False for "Copy clean
   * link", an explicit action that ignores the off switch (ARCHITECTURE.md, AD-06). A click also
   * keeps a wrapper that checks its target for harm, such as Outlook's Safe Links; a copy skips it
   * (the owner's choice, 2026-12-22).
   */
  readonly honourSitesOff: boolean;
}

/** The only schemes a target may have. */
const allowedTargetProtocols: ReadonlySet<string> = new Set(["http:", "https:"]);

/** The wrapper a parsed URL is, if any: an exact host or a label-anchored suffix, and its path. */
function wrapperFor(parsedUrl: URL): RedirectWrapper | undefined {
  return redirectWrappers.find(
    (redirectWrapper) =>
      (redirectWrapper.hosts.includes(parsedUrl.hostname) ||
        redirectWrapper.hostSuffixes.some((hostSuffix) =>
          parsedUrl.hostname.endsWith(hostSuffix),
        ) ||
        redirectWrapper.hostPattern?.test(parsedUrl.hostname) === true) &&
      redirectWrapper.pathPattern.test(parsedUrl.pathname),
  );
}

/** Bing's mark before the base64 target. */
const bingTargetMark = "a1";

/**
 * Decode a target as its wrapper wrote it, or `undefined` when it is not decodable. Bing writes
 * `a1` and the URL in URL-safe base64; anything else that is not exactly that is refused.
 */
function decodedTargetOf(rawTarget: string, targetEncoding: TargetEncoding): string | undefined {
  switch (targetEncoding) {
    case "url-encoded":
      return rawTarget;
    case "bing-base64": {
      const base64Part = rawTarget.startsWith(bingTargetMark)
        ? rawTarget.slice(bingTargetMark.length)
        : "";
      const unpaddedBase64 = base64Part.replace(/=+$/, "");
      // A base64 length of 4n+1, or padding on a length that is not a multiple of 4, is not
      // base64 at all: `atob` would throw, and one malformed link must never stop the rest of a
      // page being cleaned (the review of 2026-11-04).
      if (
        !/^[A-Za-z0-9_-]+={0,2}$/.test(base64Part) ||
        unpaddedBase64.length % 4 === 1 ||
        (base64Part.length !== unpaddedBase64.length && base64Part.length % 4 !== 0)
      ) {
        return undefined;
      }
      const standardBase64 = unpaddedBase64.replaceAll("-", "+").replaceAll("_", "/");
      const decodedBytes = Uint8Array.from(atob(standardBase64), (character) =>
        character.charCodeAt(0),
      );
      return new TextDecoder("utf-8", { fatal: false }).decode(decodedBytes);
    }
    default: {
      const unhandledEncoding: never = targetEncoding;
      return unhandledEncoding;
    }
  }
}

/** Decode a percent-encoded path part, or `undefined` when it is not valid encoding. */
function decodedPathPart(pathPart: string): string | undefined {
  try {
    return decodeURIComponent(pathPart);
  } catch (decodeError: unknown) {
    // Only malformed encoding throws here: the link is then left as the page wrote it.
    if (decodeError instanceof URIError) {
      return undefined;
    }
    throw decodeError;
  }
}

/** Every value a wrapper's URL may carry its target in, undecoded beyond the URL's own encoding. */
function rawTargetsOf(parsedUrl: URL, redirectWrapper: RedirectWrapper): readonly string[] {
  const pathPart = redirectWrapper.targetPathPattern?.exec(parsedUrl.pathname)?.[1];
  const pathTarget = pathPart === undefined ? undefined : decodedPathPart(pathPart);
  const parameterTargets = redirectWrapper.targetParameterNames.map((targetParameterName) =>
    parsedUrl.searchParams.get(targetParameterName),
  );
  return [pathTarget, ...parameterTargets].filter(
    (rawTarget) => rawTarget !== undefined && rawTarget !== null && rawTarget !== "",
  ) as readonly string[];
}

/** The destination one wrapper carries, or `undefined` when the URL is not a wrapper of one. */
function targetOfOneWrapper(url: string, keepsSecurityChecks: boolean): string | undefined {
  if (!URL.canParse(url)) {
    return undefined;
  }
  const parsedUrl = new URL(url);
  const redirectWrapper = wrapperFor(parsedUrl);
  if (
    redirectWrapper === undefined ||
    (keepsSecurityChecks && redirectWrapper.isSecurityCheck === true)
  ) {
    return undefined;
  }
  for (const rawTarget of rawTargetsOf(parsedUrl, redirectWrapper)) {
    const decodedTarget = decodedTargetOf(rawTarget, redirectWrapper.targetEncoding);
    if (decodedTarget !== undefined && URL.canParse(decodedTarget)) {
      const parsedTarget = new URL(decodedTarget);
      if (allowedTargetProtocols.has(parsedTarget.protocol)) {
        return parsedTarget.href;
      }
    }
  }
  return undefined;
}

/** How many wrappers inside one another are opened: mail filters wrap links that are wrapped. */
const maximumWrapperDepth = 5;

/**
 * The destination a wrapped URL carries, decoded but not cleaned, or `undefined` when the URL is
 * not a known wrapper or its target is not an absolute `http:` or `https:` URL.
 *
 * @param url - A link's URL, as `HTMLAnchorElement.href` gives it.
 * @param keepsSecurityChecks - Whether a wrapper that checks its target for harm is left on.
 * @returns The target, as an absolute http(s) URL, or `undefined`.
 */
export function wrapperTargetOf(url: string, keepsSecurityChecks: boolean): string | undefined {
  let innermostTarget: string | undefined;
  for (let wrapperDepth = 0; wrapperDepth < maximumWrapperDepth; wrapperDepth += 1) {
    const nextTarget = targetOfOneWrapper(innermostTarget ?? url, keepsSecurityChecks);
    if (nextTarget === undefined) {
      break;
    }
    innermostTarget = nextTarget;
  }
  return innermostTarget;
}
