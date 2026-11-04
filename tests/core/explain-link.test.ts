/** "Test a link": what Link Cleaner would make of a pasted link, and what it would remove. */
import { describe, expect, it } from "vitest";

import { explainLink } from "../../src/core/explain-link.ts";
import { defaultSiteSettings, withParameterKept } from "../../src/core/settings.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

describe("explainLink", () => {
  it("[DR-01] shows the clean link and the names removed", () => {
    expect(
      explainLink(
        "https://shop.example/p?id=7&utm_source=news&fbclid=x",
        trackingRuleData,
        defaultSiteSettings,
      ),
    ).toEqual({
      isLink: true,
      cleanUrl: "https://shop.example/p?id=7",
      removedNames: ["utm_source", "fbclid"],
      isRewritten: false,
    });
  });

  it("[DR-04] says when the link went through a wrapper or was shortened", () => {
    expect(
      explainLink(
        "https://www.google.com/url?q=https%3A%2F%2Fnews.example%2Fstory%3Futm_source%3Dx",
        trackingRuleData,
        defaultSiteSettings,
      ),
    ).toEqual({
      isLink: true,
      cleanUrl: "https://news.example/story",
      removedNames: ["utm_source"],
      isRewritten: true,
    });
  });

  it("[DR-03] honours a name kept on the link's site", () => {
    const keptOnShop = withParameterKept(defaultSiteSettings, "shop.example", "utm_source");
    expect(
      explainLink("https://shop.example/p?utm_source=x", trackingRuleData, keptOnShop),
    ).toEqual({
      isLink: true,
      cleanUrl: "https://shop.example/p?utm_source=x",
      removedNames: [],
      isRewritten: false,
    });
  });

  it.each(["", "not a link", "javascript:alert(1)", "ftp://files.example/x"])(
    "[GR-01] says %j is not a web link",
    (notALink) => {
      expect(explainLink(notALink, trackingRuleData, defaultSiteSettings).isLink).toBe(false);
    },
  );

  it("[DR-01] trims spaces around a pasted link", () => {
    expect(
      explainLink("  https://shop.example/p?gclid=x \n", trackingRuleData, defaultSiteSettings)
        .cleanUrl,
    ).toBe("https://shop.example/p");
  });
});
