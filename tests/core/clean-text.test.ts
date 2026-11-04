/** "Copy clean links" on selected text: every web link in it cleaned, the rest of the text kept. */
import { describe, expect, it } from "vitest";

import { cleanLinksInText } from "../../src/core/clean-text.ts";
import { defaultSiteSettings } from "../../src/core/settings.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

describe("cleanLinksInText", () => {
  it("[DR-04] cleans every link and keeps the words around them", () => {
    expect(
      cleanLinksInText(
        "Read https://news.example/story?utm_source=x&id=7 and https://shop.example/p?fbclid=y.",
        trackingRuleData,
        defaultSiteSettings,
      ),
    ).toEqual({
      text: "Read https://news.example/story?id=7 and https://shop.example/p.",
      cleanedLinkCount: 2,
    });
  });

  it("[DR-04] keeps closing punctuation outside a link, and unwraps wrappers", () => {
    expect(
      cleanLinksInText(
        "(see https://www.google.com/url?q=https%3A%2F%2Fnews.example%2Fa%3Fgclid%3Dz), done",
        trackingRuleData,
        defaultSiteSettings,
      ).text,
    ).toBe("(see https://news.example/a), done");
  });

  it("[GR-01] leaves text without links, and clean links, exactly as it was", () => {
    const plainText = "No links here, just https words and www.example.com without a scheme.";
    expect(cleanLinksInText(plainText, trackingRuleData, defaultSiteSettings)).toEqual({
      text: plainText,
      cleanedLinkCount: 0,
    });
    const cleanLinkText = "Already clean: https://news.example/story?id=7";
    expect(cleanLinksInText(cleanLinkText, trackingRuleData, defaultSiteSettings).text).toBe(
      cleanLinkText,
    );
  });

  it.each([
    [
      "见 https://news.example/a?utm_source=x，然后点击这里",
      "见 https://news.example/a，然后点击这里",
    ],
    ["https://a.example/?utm_source=x—see below", "https://a.example/—see below"],
  ])("[GR-01] keeps the words written right after a link: %s", (selectedText, expectedText) => {
    expect(cleanLinksInText(selectedText, trackingRuleData, defaultSiteSettings).text).toBe(
      expectedText,
    );
  });

  it("[GR-01] does not stop on a malformed Bing link", () => {
    expect(
      cleanLinksInText(
        "https://www.bing.com/ck/a?u=a1abcde then https://b.example/?fbclid=x",
        trackingRuleData,
        defaultSiteSettings,
      ).text,
    ).toBe("https://www.bing.com/ck/a?u=a1abcde then https://b.example/");
  });

  it("[GR-01] never touches a javascript: or data: link in the text", () => {
    const unsafeText = "javascript:alert(1) data:text/html,hi";
    expect(cleanLinksInText(unsafeText, trackingRuleData, defaultSiteSettings).text).toBe(
      unsafeText,
    );
  });
});
