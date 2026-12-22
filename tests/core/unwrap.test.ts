/** EC-06: redirect wrappers are skipped to their cleaned target, and unsafe targets are refused. */
import { describe, expect, it } from "vitest";
import { rewriteLink } from "../../src/core/rewrite.ts";
import { defaultSiteSettings, withSiteOff } from "../../src/core/settings.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

describe("a redirect wrapper", () => {
  it.each([
    [
      "https://www.google.com/url?q=https%3A%2F%2Fnews.example%2Fstory%3Fid%3D7&sa=D&usg=AOvVaw",
      "https://news.example/story?id=7",
    ],
    [
      "https://www.google.com/url?sa=t&url=https%3A%2F%2Fnews.example%2Fstory%3Futm_source%3Dgoogle%26id%3D7",
      "https://news.example/story?id=7",
    ],
    [
      "https://l.facebook.com/l.php?u=https%3A%2F%2Fshop.example%2Fitem%3Ffbclid%3DIwAR0%26color%3Dred&h=AT0",
      "https://shop.example/item?color=red",
    ],
    [
      "https://www.youtube.com/redirect?event=video_description&q=https%3A%2F%2Fblog.example%2Fpost&v=dQw4w9WgXcQ",
      "https://blog.example/post",
    ],
    [
      "https://l.instagram.com/?u=https%3A%2F%2Fshop.example%2F%3Figshid%3DMzRl&e=AT0",
      "https://shop.example/",
    ],
    [
      "https://nam12.safelinks.protection.outlook.com/?url=https%3A%2F%2Fnews.example%2Fstory%3Futm_medium%3Demail&data=05%7C01&sdata=abc&reserved=0",
      "https://news.example/story",
    ],
    [
      "https://slack-redir.net/link?url=https%3A%2F%2Fblog.example%2Fpost%3Ffbclid%3Dx",
      "https://blog.example/post",
    ],
    [
      "https://out.reddit.com/t3_1abcde?url=https%3A%2F%2Fshop.example%2Fitem&token=AQAA&app_name=web",
      "https://shop.example/item",
    ],
    [
      "https://steamcommunity.com/linkfilter/?url=https%3A%2F%2Fnews.example%2Fstory",
      "https://news.example/story",
    ],
    [
      "https://steamcommunity.com/linkfilter/?u=https%3A%2F%2Fnews.example%2Fstory",
      "https://news.example/story",
    ],
    [
      "https://duckduckgo.com/l/?uddg=https%3A%2F%2Fnews.example%2Fstory%3Futm_source%3Dddg&rut=abc",
      "https://news.example/story",
    ],
    [
      // Bing's target is "a1" and the URL in URL-safe base64 (here https://news.example/story?utm_source=bing).
      "https://www.bing.com/ck/a?!&&p=abc&u=a1aHR0cHM6Ly9uZXdzLmV4YW1wbGUvc3Rvcnk_dXRtX3NvdXJjZT1iaW5n&ntb=1",
      "https://news.example/story",
    ],
    ["https://www.google.co.uk/url?q=https%3A%2F%2Fnews.example%2F", "https://news.example/"],
    [
      "https://www.google.de/url?url=https%3A%2F%2Fnews.example%2F&q=kettles",
      "https://news.example/",
    ],
    [
      "https://l.threads.com/?u=https%3A%2F%2Fnews.example%2F%3Futm_source%3Dthreads&e=AT0",
      "https://news.example/",
    ],
    ["https://l.messenger.com/l.php?u=https%3A%2F%2Fnews.example%2F", "https://news.example/"],
    ["https://l.wl.co/l?u=https%3A%2F%2Fnews.example%2F", "https://news.example/"],
    [
      "https://www.linkedin.com/redir/redirect?url=https%3A%2F%2Fnews.example%2F&urlhash=x",
      "https://news.example/",
    ],
    [
      "https://www.linkedin.com/safety/go?url=https%3A%2F%2Fnews.example%2F",
      "https://news.example/",
    ],
    [
      "https://www.tiktok.com/link/v2?aid=1988&target=https%3A%2F%2Fnews.example%2F",
      "https://news.example/",
    ],
    [
      "https://www.pinterest.com/offsite/?url=https%3A%2F%2Fnews.example%2F",
      "https://news.example/",
    ],
    ["https://vk.com/away.php?to=https%3A%2F%2Fnews.example%2F", "https://news.example/"],
    ["https://t.umblr.com/redirect?z=https%3A%2F%2Fnews.example%2F&t=x", "https://news.example/"],
    ["https://exit.sc/?url=https%3A%2F%2Fnews.example%2F", "https://news.example/"],
    [
      "https://r.search.yahoo.com/_ylt=Awr/RV=2/RE=17/RO=10/RU=https%3a%2f%2fnews.example%2fstory%3fid%3d7/RK=2/RS=x-",
      "https://news.example/story?id=7",
    ],
    [
      // A mail filter's wrapper around a wrapped link.
      `https://nam12.safelinks.protection.outlook.com/?url=${encodeURIComponent("https://www.google.com/url?q=https%3A%2F%2Fnews.example%2F%3Ffbclid%3Dx")}`,
      "https://news.example/",
    ],
  ])("[DR-04] skips %s to %s", (wrappedUrl, expectedTarget) => {
    expect(
      rewriteLink(wrappedUrl, trackingRuleData, defaultSiteSettings, { honourSitesOff: false }),
    ).toBe(expectedTarget);
  });

  it.each([
    ["javascript", "https://www.google.com/url?q=javascript%3Aalert(document.domain)"],
    [
      "data",
      "https://l.facebook.com/l.php?u=data%3Atext%2Fhtml%2C%3Cscript%3Ealert(1)%3C%2Fscript%3E",
    ],
    ["a leading space and mixed case", "https://www.google.com/url?q=%20JaVaScRiPt:alert(1)"],
    [
      "a double-encoded target",
      "https://www.google.com/url?q=https%253A%252F%252Fevil.example%252F",
    ],
    ["a scheme-relative target", "https://www.google.com/url?q=%2F%2Fevil.example%2F"],
    ["a relative target", "https://www.google.com/url?q=%2Fsearch%3Fq%3Dx"],
    ["a Yahoo target that is not valid encoding", "https://r.search.yahoo.com/RU=https%3a%2/RK=2"],
    ["a Google look-alike host", "https://www.google.evil.example/url?q=https%3A%2F%2Fx.example"],
    ["no target", "https://www.google.com/url?sa=t"],
    ["a file target", "https://www.youtube.com/redirect?q=file%3A%2F%2F%2Fetc%2Fpasswd"],
    ["a Bing target that is not base64", "https://www.bing.com/ck/a?u=a1%%%%"],
    [
      "a Bing target without the a1 mark",
      "https://www.bing.com/ck/a?u=aHR0cHM6Ly9uZXdzLmV4YW1wbGUv",
    ],
    [
      "a Bing target that decodes to javascript:",
      `https://www.bing.com/ck/a?u=a1${Buffer.from("javascript:alert(1)").toString("base64url")}`,
    ],
    [
      "a Safe Links look-alike host",
      "https://safelinks.protection.outlook.com.evil.example/?url=https%3A%2F%2Fx.example",
    ],
  ])("[GR-01] refuses %s, leaving the link as it was", (_label, wrappedUrl) => {
    expect(
      rewriteLink(wrappedUrl, trackingRuleData, defaultSiteSettings, { honourSitesOff: false }),
    ).toBeUndefined();
  });

  it.each([
    "https://www.google.com/search?q=https%3A%2F%2Fnews.example%2F",
    "https://www.facebook.com/l.php?u=https%3A%2F%2Fnews.example%2F",
    "https://evil.example/url?q=https%3A%2F%2Fnews.example%2F",
    "https://news.example/story?id=7",
    "not a url",
  ])("[GR-01] leaves %s alone: not a known wrapper", (otherUrl) => {
    expect(
      rewriteLink(otherUrl, trackingRuleData, defaultSiteSettings, { honourSitesOff: false }),
    ).toBeUndefined();
  });
});

describe("a redirect wrapper and a destination turned off", () => {
  const breaksOff = withSiteOff(defaultSiteSettings, "breaks.example");
  const wrappedToBreaks =
    "https://www.google.com/url?q=https%3A%2F%2Fbreaks.example%2Fapp%3Futm_source%3Dx";

  it("[DR-03] skips the wrapper but leaves the destination's parameters when its site is off", () => {
    expect(
      rewriteLink(wrappedToBreaks, trackingRuleData, breaksOff, { honourSitesOff: true }),
    ).toBe("https://breaks.example/app?utm_source=x");
  });

  it("[DR-04] still cleans for Copy clean link, which ignores the off switch", () => {
    expect(
      rewriteLink(wrappedToBreaks, trackingRuleData, breaksOff, { honourSitesOff: false }),
    ).toBe("https://breaks.example/app");
  });

  it("[GR-01] still refuses an unsafe target on a site turned off", () => {
    expect(
      rewriteLink(
        "https://www.google.com/url?q=javascript%3Aalert(1)",
        trackingRuleData,
        withSiteOff(defaultSiteSettings, "google.com"),
        { honourSitesOff: true },
      ),
    ).toBeUndefined();
  });
});

describe("a wrapper that checks its target for harm", () => {
  const safeLink =
    "https://nam12.safelinks.protection.outlook.com/?url=https%3A%2F%2Fnews.example%2Fstory";

  it("[GR-01] keeps Outlook's Safe Links on a click, and skips it for a copy", () => {
    // The owner's choice of 2026-12-22: a click keeps Microsoft's phishing check.
    expect(
      rewriteLink(safeLink, trackingRuleData, defaultSiteSettings, { honourSitesOff: true }),
    ).toBeUndefined();
    expect(
      rewriteLink(safeLink, trackingRuleData, defaultSiteSettings, { honourSitesOff: false }),
    ).toBe("https://news.example/story");
  });

  it("[GR-01] a click through another wrapper stops at the check", () => {
    const wrappedSafeLink = `https://www.google.com/url?q=${encodeURIComponent(safeLink)}`;
    expect(
      rewriteLink(wrappedSafeLink, trackingRuleData, defaultSiteSettings, { honourSitesOff: true }),
    ).toBe(safeLink);
  });
});
