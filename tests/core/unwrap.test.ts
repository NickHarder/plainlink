/** EC-06: redirect wrappers are skipped to their cleaned target, and unsafe targets are refused. */
import { describe, expect, it } from "vitest";
import { defaultSiteSettings, withSiteOff } from "../../src/core/settings.ts";
import { unwrapRedirect } from "../../src/core/unwrap.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

describe("unwrapRedirect", () => {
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
  ])("[DR-04] skips %s to %s", (wrappedUrl, expectedTarget) => {
    expect(unwrapRedirect(wrappedUrl, trackingRuleData)).toBe(expectedTarget);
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
    expect(unwrapRedirect(wrappedUrl, trackingRuleData)).toBeUndefined();
  });

  it.each([
    "https://www.google.com/search?q=https%3A%2F%2Fnews.example%2F",
    "https://www.facebook.com/l.php?u=https%3A%2F%2Fnews.example%2F",
    "https://evil.example/url?q=https%3A%2F%2Fnews.example%2F",
    "https://news.example/story?id=7",
    "not a url",
  ])("[GR-01] leaves %s alone: not a known wrapper", (otherUrl) => {
    expect(unwrapRedirect(otherUrl, trackingRuleData)).toBeUndefined();
  });
});

describe("unwrapRedirect and a destination turned off", () => {
  const breaksOff = withSiteOff(defaultSiteSettings, "breaks.example");
  const wrappedToBreaks =
    "https://www.google.com/url?q=https%3A%2F%2Fbreaks.example%2Fapp%3Futm_source%3Dx";

  it("[DR-03] skips the wrapper but leaves the destination's parameters when its site is off", () => {
    expect(
      unwrapRedirect(wrappedToBreaks, trackingRuleData, breaksOff, { honourSitesOff: true }),
    ).toBe("https://breaks.example/app?utm_source=x");
  });

  it("[DR-04] still cleans for Copy clean link, which ignores the off switch", () => {
    expect(
      unwrapRedirect(wrappedToBreaks, trackingRuleData, breaksOff, { honourSitesOff: false }),
    ).toBe("https://breaks.example/app");
  });

  it("[GR-01] still refuses an unsafe target on a site turned off", () => {
    expect(
      unwrapRedirect(
        "https://www.google.com/url?q=javascript%3Aalert(1)",
        trackingRuleData,
        withSiteOff(defaultSiteSettings, "google.com"),
        { honourSitesOff: true },
      ),
    ).toBeUndefined();
  });
});
