/** Links that work like a password: which are told, what is shown of them, and what is left alone. */
import { describe, expect, it } from "vitest";

import {
  secretLinkIn,
  secretPartOf,
  withSecretLinksCutToSite,
} from "../../src/core/secret-link.ts";

/** Made up, and put together here so that no scan for real keys mistakes it for one. */
const key = "a1b2".repeat(5);
const signedToken = ['{"alg":"HS256"}', '{"sub":"1234"}', "signature"]
  .map((part) => btoa(part).replaceAll("=", ""))
  .join(".");

describe("secretPartOf", () => {
  it.each([
    [
      "Devise",
      `https://app.example/users/password/edit?reset_password_token=${key}`,
      "reset_password_token=…",
    ],
    [
      "Firebase",
      `https://app.example/__/auth/action?mode=resetPassword&oobCode=${key}`,
      "oobCode=…",
    ],
    ["WordPress", `https://blog.example/wp-login.php?action=rp&key=${key}&login=ann`, "key=…"],
    ["Django", `https://app.example/reset/MQ/c3abcd-${key}${key}/`, "/reset/MQ/…"],
    [
      "a magic link",
      "https://app.example/magic-link/3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      "/magic-link/…",
    ],
    ["an OAuth code", `https://app.example/auth/callback?code=${key}`, "code=…"],
    ["a one-time number", "https://app.example/verify?otp=48210394", "otp=…"],
    [
      "a token in the fragment",
      `https://app.example/#access_token=${key}&type=recovery`,
      "access_token=…",
    ],
    ["a token in a hash route", `https://app.example/#/reset?token=${key}`, "token=…"],
    ["an invitation", `https://team.example/invite/${key}`, "/invite/…"],
    [
      "a signed file",
      `https://b.s3.amazonaws.com/f.pdf?X-Amz-Signature=${key}`,
      "X-Amz-Signature=…",
    ],
    ["Dropbox", `https://www.dropbox.com/scl/fi/ab/f.pdf?rlkey=${key}&dl=0`, "rlkey=…"],
    [
      "Google Docs",
      "https://docs.google.com/document/d/1A2b3C4d5E6f7G8h9I0jKlMnOpQrStUv/edit?usp=sharing",
      "docs.google.com/…",
    ],
    [
      "SharePoint",
      "https://acme.sharepoint.com/:w:/g/personal/ann/Ea1b2c3",
      "acme.sharepoint.com/…",
    ],
    ["a signed token", `https://app.example/x/${signedToken}`, "eyJ…"],
    ["a password in the address", "https://ann:hunter2@files.example/", "ann:…@"],
    [
      "Azure's signature, with a slash in it",
      "https://acct.blob.core.windows.net/c/f.pdf?sp=r&sig=abC1%2FdEf2GhI3jKl4MnO5pQr6StU7vWx8%3D",
      "sig=…",
    ],
    [
      "a key after a user's own id",
      `https://app.example/users/3f2504e0-4f89-41d3-9a0c-0305e82c3301/reset-password/${key}`,
      "/users/3f2504e0-4f89-41d3-9a0c-0305e82c3301/reset-password/…",
    ],
  ])("tells %s", (_what, url, expectedPart) => {
    expect(secretPartOf(url)).toBe(expectedPart);
  });

  it.each([
    ["a home page", "https://shop.example/"],
    ["an article about passwords", "https://news.example/2026/how-to-reset-your-password-in-2026"],
    ["a product with a code", "https://shop.example/p/B0ABCDEFGH?code=SPRING2026"],
    ["a sign-in page", "https://app.example/login?next=/account"],
    ["a search", "https://search.example/?q=token+ring+network"],
    ["a video", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"],
    ["a commit", "https://github.com/o/r/commit/9f8b3c2a7d6e5f4a1b0c9f8b3c2a7d6e5f4a1b0c"],
    ["an empty token", "https://app.example/reset?token="],
    ["a page's own help on tokens", "https://docs.example/api?topic=access_token"],
    ["another kind of address", "javascript:alert(1)"],
    ["no address", "not a link"],
  ])("leaves %s alone", (_what, url) => {
    expect(secretPartOf(url)).toBeUndefined();
  });

  it("answers at once for an address built to be slow", () => {
    const startedAtMilliseconds = performance.now();
    secretPartOf(`https://a.example/${"reset-".repeat(30_000)}?${"token=&".repeat(20_000)}`);
    secretPartOf(`https://docs.google.com/${"d/".repeat(60_000)}`);
    secretPartOf(`https://a.example/${"eyJ".repeat(50_000)}`);
    expect(performance.now() - startedAtMilliseconds).toBeLessThan(500);
  });
});

describe("text with links", () => {
  const secretUrl = `https://app.example/reset?token=${key}`;

  it("finds the link among others", () => {
    expect(secretLinkIn(`Is this safe?\nhttps://shop.example/ ${secretUrl}`)).toEqual({
      url: secretUrl,
      secretPart: "token=…",
    });
    expect(secretLinkIn("https://shop.example/ and nothing else")).toBeUndefined();
  });

  it("reads one address written without https://", () => {
    const bareAddress = secretUrl.replace("https://", "");
    expect(secretLinkIn(bareAddress)?.secretPart).toBe("token=…");
    expect(withSecretLinksCutToSite(bareAddress)).toBe("https://app.example/");
  });

  it("cuts only that link to its site", () => {
    expect(withSecretLinksCutToSite(`https://shop.example/a ${secretUrl}`)).toBe(
      "https://shop.example/a https://app.example/",
    );
  });
});
