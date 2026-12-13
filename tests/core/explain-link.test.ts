/** "Test a link": what Plainlink would make of a pasted link, and what it would remove. */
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
      rewriteSteps: [],
    });
  });

  it("[DR-04] says the link went through a tracking redirect", () => {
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
      rewriteSteps: ["redirect"],
    });
  });

  it("[DR-04] says an Amazon product link was shortened, and which names went with the path", () => {
    expect(
      explainLink(
        "https://www.amazon.com/Kettle/dp/B08N5WRWNW/ref=sr_1_3?th=1&utm_source=x",
        trackingRuleData,
        defaultSiteSettings,
      ),
    ).toEqual({
      isLink: true,
      cleanUrl: "https://www.amazon.com/dp/B08N5WRWNW?th=1",
      removedNames: ["utm_source"],
      rewriteSteps: ["amazon"],
    });
  });

  it("[DR-04] names each step when a redirect leads to an Amazon product link", () => {
    expect(
      explainLink(
        "https://www.google.com/url?q=https%3A%2F%2Fwww.amazon.com%2FKettle%2Fdp%2FB08N5WRWNW",
        trackingRuleData,
        defaultSiteSettings,
      ).rewriteSteps,
    ).toEqual(["redirect", "amazon"]);
  });

  it("[DR-03] honours a name kept on the link's site", () => {
    const keptOnShop = withParameterKept(defaultSiteSettings, "shop.example", "utm_source");
    expect(
      explainLink("https://shop.example/p?utm_source=x", trackingRuleData, keptOnShop),
    ).toEqual({
      isLink: true,
      cleanUrl: "https://shop.example/p?utm_source=x",
      removedNames: [],
      rewriteSteps: [],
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
