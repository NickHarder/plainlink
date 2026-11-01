/** EC-09: a name kept on one site stays there, and only there; everything else is still removed. */
import { describe, expect, it } from "vitest";

import { cleanForSite } from "../../src/core/clean-url.ts";
import { buildDynamicRules, globalRedirectRuleId } from "../../src/core/dnr-rules.ts";
import { defaultSiteSettings, withParameterKept } from "../../src/core/settings.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

const keptSiOnYouTube = withParameterKept(defaultSiteSettings, "www.youtube.com", "si");
const keptUtmSourceOnNews = withParameterKept(defaultSiteSettings, "news.example", "utm_source");

describe("cleanForSite with a kept name", () => {
  it("[DR-03] keeps si on the site it is kept on, and still removes the rest there", () => {
    expect(
      cleanForSite(
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=AbC&utm_source=share",
        trackingRuleData,
        keptSiOnYouTube,
      ),
    ).toEqual({
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=AbC",
      removed: ["utm_source"],
    });
  });

  it("[DR-03] still removes si on another site with the same rule", () => {
    expect(
      cleanForSite("https://open.spotify.com/track/x?si=AbC", trackingRuleData, keptSiOnYouTube),
    ).toEqual({ url: "https://open.spotify.com/track/x", removed: ["si"] });
  });

  it("[DR-03] keeps a global name on its site and its subdomains, and nowhere else", () => {
    expect(
      cleanForSite(
        "https://www.news.example/a?utm_source=x&fbclid=y",
        trackingRuleData,
        keptUtmSourceOnNews,
      ),
    ).toEqual({ url: "https://www.news.example/a?utm_source=x", removed: ["fbclid"] });
    expect(
      cleanForSite("https://shop.example/a?utm_source=x", trackingRuleData, keptUtmSourceOnNews),
    ).toEqual({ url: "https://shop.example/a", removed: ["utm_source"] });
  });
});

describe("buildDynamicRules with a kept name", () => {
  it("[DR-03] writes a rule for the site without the kept name, and the global rule skips it", () => {
    const dynamicRules = buildDynamicRules(trackingRuleData, keptUtmSourceOnNews);
    const newsRule = dynamicRules.find((dynamicRule) =>
      dynamicRule.condition.requestDomains?.includes("news.example"),
    );
    const removedOnNews = newsRule?.action.redirect?.transform?.queryTransform?.removeParams ?? [];
    expect(removedOnNews).not.toContain("utm_source");
    expect(removedOnNews).toContain("fbclid");
    const globalRule = dynamicRules.find((dynamicRule) => dynamicRule.id === globalRedirectRuleId);
    expect(globalRule?.condition.excludedRequestDomains).toContain("news.example");
  });

  it("[DR-03] ranks a kept name on www.youtube.com above the youtube.com rule", () => {
    const dynamicRules = buildDynamicRules(trackingRuleData, keptSiOnYouTube);
    const rulesByHost = (host: string) =>
      dynamicRules.find((dynamicRule) => dynamicRule.condition.requestDomains?.[0] === host);
    const keptRule = rulesByHost("www.youtube.com");
    const dataRule = rulesByHost("youtube.com");
    expect(keptRule?.action.redirect?.transform?.queryTransform?.removeParams).not.toContain("si");
    expect(keptRule?.action.redirect?.transform?.queryTransform?.removeParams).toContain(
      "utm_source",
    );
    expect(keptRule?.priority ?? 0).toBeGreaterThan(dataRule?.priority ?? 0);
  });

  it("[DR-03] merges a kept name on a host the data has a rule for into that one rule", () => {
    const keptSiOnYouTubeDotCom = withParameterKept(defaultSiteSettings, "youtube.com", "si");
    const youTubeRules = buildDynamicRules(trackingRuleData, keptSiOnYouTubeDotCom).filter(
      (dynamicRule) => dynamicRule.condition.requestDomains?.includes("youtube.com"),
    );
    expect(youTubeRules).toHaveLength(1);
    expect(youTubeRules[0]?.action.redirect?.transform?.queryTransform?.removeParams).not.toContain(
      "si",
    );
  });
});
