/**
 * Links that work like a password: whoever has one can reset the account, sign in or open the
 * file. They are told by a part that names a key and holds a value no one would type. A pure
 * function of the link, so vitest covers it without a browser; nothing is looked up.
 */

/** Names, without their separators, whose value is a key, besides any that ends in "token". */
const keyNames: ReadonlySet<string> = new Set([
  "accesskey",
  "activationcode",
  "activationkey",
  "apikey",
  "authcode",
  "authkey",
  "confirmationcode",
  "invitecode",
  "jwt",
  "magiclink",
  "oobcode",
  "resetcode",
  "resetkey",
  "resourcekey",
  "rlkey",
  "sessionid",
  "sharekey",
  "sig",
  "signature",
  "verificationcode",
  "xamzsignature",
  "xgoogsignature",
]);

/** Names that hold a key only on a page about an account, such as `/reset?key=`. */
const keyNamesOnAccountPages: ReadonlySet<string> = new Set([
  "code",
  "hash",
  "id",
  "key",
  "otp",
  "secret",
  "t",
  "ticket",
]);

/** Words in a path that say the page is about getting into an account or a shared file. */
const accountWordPattern =
  /(?:^|[^a-z])(?:reset|forgot|recover|recovery|passw(?:or)?d|lostpassword|rp|magic|magiclink|signin|login|logon|auth|verify|verification|confirm|confirmation|activate|activation|invite|invitation|invitations|share|shared|sharing)(?:$|[^a-z])/i;

/** Hosts whose links open one shared file for whoever has them, and the paths that do. */
const sharedFilePatterns: readonly RegExp[] = [
  /^https:\/\/(?:docs|drive)\.google\.com\/(?:.*\/)?(?:d|folders)\/[\w-]{20,}/,
  /^https:\/\/1drv\.ms\/./,
  /^https:\/\/[\w-]+\.sharepoint\.com\/:[a-z]:\//,
  /^https:\/\/we\.tl\/t-/,
];

/** The shortest value taken for a key. */
const shortestKeyLength = 8;

/** The shortest run of letters and digits in a path taken for a key: longer than words are. */
const shortestPathKeyLength = 16;

/** How much of a link is read: more than browsers and servers take, and never slow. */
const longestReadLength = 8_000;

/** A signed token (JWT), wherever it stands. */
const signedTokenPattern = /eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/;

const uuidPattern = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i;

/** Whether text mixes letters and digits, as made-up keys do and words do not. */
function mixesLettersAndDigits(text: string): boolean {
  return /[a-z]/i.test(text) && /\d/.test(text);
}

/** Whether a value could be a key: long enough, and not a plain word, a sentence or an address. */
function looksLikeKey(value: string): boolean {
  // A signature in base64 may hold "/", and a "+" that reads as a space.
  const isSignature =
    /^[\w+/ -]{20,}={0,2}$/.test(value) && /\d/.test(value) && /[A-Z]/.test(value);
  return (
    value.length >= shortestKeyLength &&
    (isSignature || !/[\s/]/.test(value)) &&
    (mixesLettersAndDigits(value) || value.length >= shortestPathKeyLength || /^\d+$/.test(value))
  );
}

/** Whether a piece of a path is a key rather than a title: its runs of characters are too long. */
function isKeySegment(segment: string): boolean {
  return (
    uuidPattern.test(segment) ||
    segment
      .split(/[^A-Za-z0-9]/)
      .some((run) => run.length >= shortestPathKeyLength && mixesLettersAndDigits(run))
  );
}

/** The named parts of a link: its query, and a fragment written as one. */
function namedPartsOf(link: URL): readonly (readonly [string, string])[] {
  const fragment = link.hash.slice(1);
  const fragmentQuery = fragment.slice(fragment.indexOf("?") + 1);
  return [...link.searchParams, ...new URLSearchParams(fragmentQuery)];
}

/** Whether a named part holds a key. */
function isKeyPart(name: string, value: string, isAccountPage: boolean): boolean {
  const plainName = name.toLowerCase().replaceAll(/[^a-z0-9]/g, "");
  const isKeyName =
    plainName.endsWith("token") ||
    keyNames.has(plainName) ||
    (isAccountPage && keyNamesOnAccountPages.has(plainName));
  return isKeyName && looksLikeKey(value);
}

/**
 * The part of a link that works like a password, as it can be shown: its name or its place, never
 * its value.
 *
 * @param url - The link.
 * @returns Such as `token=…`, or `undefined` when the link holds none that can be told.
 */
export function secretPartOf(url: string): string | undefined {
  const readUrl = url.slice(0, longestReadLength);
  if (!URL.canParse(readUrl)) {
    return undefined;
  }
  const link = new URL(readUrl);
  if (link.protocol !== "http:" && link.protocol !== "https:") {
    return undefined;
  }
  if (link.password !== "") {
    return `${link.username}:…@`;
  }
  const path = `${link.pathname}${link.hash.split("?")[0]}`;
  const isAccountPage = accountWordPattern.test(path) || /[?&]action=rp\b/.test(link.search);
  const keyPart = namedPartsOf(link).find(([name, value]) => isKeyPart(name, value, isAccountPage));
  if (keyPart !== undefined) {
    return `${keyPart[0]}=…`;
  }
  const segments = path.split("/");
  const accountWordIndex = segments.findIndex((segment) => accountWordPattern.test(segment));
  const keySegmentIndex = segments.findIndex(
    (segment, segmentIndex) => segmentIndex > accountWordIndex && isKeySegment(segment),
  );
  if (accountWordIndex !== -1 && keySegmentIndex !== -1) {
    return `${segments.slice(0, keySegmentIndex).join("/")}/…`;
  }
  if (sharedFilePatterns.some((sharedFilePattern) => sharedFilePattern.test(link.href))) {
    return `${link.hostname}/…`;
  }
  return signedTokenPattern.test(link.href) ? "eyJ…" : undefined;
}

/** The first link in a text that works like a password, and the part that does. */
export interface SecretLink {
  readonly url: string;
  readonly secretPart: string;
}

const linkPattern = /https?:\/\/[^\s<>"']+/gi;

/** A text that is one address written without its `https://`, which scanners take too. */
const bareAddressPattern = /^[\w-]+(?:\.[\w-]+)+(?::\d+)?\/[^\s<>"']*$/;

/** The text with a bare address made whole. */
function withSchemeWritten(text: string): string {
  return bareAddressPattern.test(text.trim()) ? "https://".concat(text.trim()) : text;
}

/**
 * Look for such a link in text about to be pasted.
 *
 * @param text - One link, or any text with links in it.
 * @returns The first one found, or `undefined`.
 */
export function secretLinkIn(text: string): SecretLink | undefined {
  for (const [url] of withSchemeWritten(text).matchAll(linkPattern)) {
    const secretPart = secretPartOf(url);
    if (secretPart !== undefined) {
      return { url, secretPart };
    }
  }
  return undefined;
}

/** A text with each link in it that works like a password cut down to its site. */
export function withSecretLinksCutToSite(text: string): string {
  return withSchemeWritten(text).replaceAll(linkPattern, (url) =>
    secretPartOf(url) === undefined ? url : `${new URL(url).origin}/`,
  );
}
