/** UC-07: a parameter the user adds is removed everywhere, like a listed one, until they drop it. */
import { describe, expect, it } from "vitest";

import { cleanForSite } from "../../src/core/clean-url.ts";
import { customNameRefusal } from "../../src/core/custom-name-refusal.ts";
import { buildDynamicRules, globalRedirectRuleId } from "../../src/core/dnr-rules.ts";
import {
  defaultSiteSettings,
  maximumCustomParameters,
  parseSiteSettings,
  withCustomParameterAdded,
  withCustomParameterRemoved,
  withParameterKept,
} from "../../src/core/settings.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

const withNewTracker = withCustomParameterAdded(defaultSiteSettings, "newtracker");

describe("custom parameters", () => {
  it("[DR-03] are removed on every site, with the listed names", () => {
    expect(
      cleanForSite(
        "https://shop.example/p?id=7&newtracker=abc&utm_source=x",
        trackingRuleData,
        withNewTracker,
      ),
    ).toEqual({ url: "https://shop.example/p?id=7", removed: ["newtracker", "utm_source"] });
    expect(
      cleanForSite(
        "https://www.youtube.com/watch?v=x&newtracker=1&si=2",
        trackingRuleData,
        withNewTracker,
      ),
    ).toEqual({ url: "https://www.youtube.com/watch?v=x", removed: ["newtracker", "si"] });
  });

  it("[DR-03] go into the global rule and every host rule", () => {
    const dynamicRules = buildDynamicRules(trackingRuleData, withNewTracker);
    // The redirects of pages and frames; the others trim trackers' reports, and remove no name.
    const redirectRules = dynamicRules.filter(
      (dynamicRule) =>
        dynamicRule.action.type === "redirect" &&
        dynamicRule.condition.resourceTypes?.includes("main_frame"),
    );
    expect(redirectRules.length).toBe(1 + trackingRuleData.hostRules.length);
    for (const redirectRule of redirectRules) {
      expect(redirectRule.action.redirect?.transform?.queryTransform?.removeParams).toContain(
        "newtracker",
      );
    }
    expect(
      dynamicRules.find((dynamicRule) => dynamicRule.id === globalRedirectRuleId),
    ).toBeDefined();
  });

  it("[DR-03] can still be kept on one site", () => {
    const keptOnShop = withParameterKept(withNewTracker, "shop.example", "newtracker");
    expect(
      cleanForSite("https://shop.example/p?newtracker=abc", trackingRuleData, keptOnShop).url,
    ).toBe("https://shop.example/p?newtracker=abc");
    expect(
      cleanForSite("https://news.example/p?newtracker=abc", trackingRuleData, keptOnShop).url,
    ).toBe("https://news.example/p");
  });

  it("[DR-03] are dropped again, and added once", () => {
    const addedTwice = withCustomParameterAdded(withNewTracker, "newtracker");
    expect(addedTwice.customParameters).toEqual(["newtracker"]);
    expect(withCustomParameterRemoved(withNewTracker, "newtracker").customParameters).toEqual([]);
  });

  it.each(["", "a b", "a&b", "a=b", "x*", "a[0]", "%24x", "id", "q", "ref", "code", "state", "v"])(
    "[GR-01] refuses %j: not an exact name, or one that carries function on many sites",
    (refusedName) => {
      expect(withCustomParameterAdded(defaultSiteSettings, refusedName)).toBe(defaultSiteSettings);
    },
  );

  it("[DR-03] are read back from storage, valid ones only, up to the cap", () => {
    const manyNames = Array.from(
      { length: maximumCustomParameters + 5 },
      (_, index) => `tracker${index}`,
    );
    const parsed = parseSiteSettings({
      disabledHosts: [],
      keptParameters: {},
      customParameters: ["newtracker", "bad name", ...manyNames],
    });
    expect(parsed.customParameters[0]).toBe("newtracker");
    expect(parsed.customParameters).not.toContain("bad name");
    expect(parsed.customParameters).toHaveLength(maximumCustomParameters);
    expect(parseSiteSettings({ disabledHosts: [] }).customParameters).toEqual([]);
  });
});

describe("customNameRefusal", () => {
  it.each([
    ["utm_source", "utm_source is already removed everywhere."],
    ["id", "id is used by many sites to work, so it cannot be removed everywhere."],
    ["a b", "a b is not a parameter name: use letters, digits, - _ and . only."],
    ["", "Type a parameter name first."],
  ])("[DR-03] says why %j is refused", (refusedName, expectedReason) => {
    expect(customNameRefusal(defaultSiteSettings, refusedName, trackingRuleData)).toBe(
      expectedReason,
    );
  });

  it("[DR-03] says so when a name is already on your list, and at the cap", () => {
    expect(customNameRefusal(withNewTracker, "newtracker", trackingRuleData)).toBe(
      "newtracker is already on your list.",
    );
    const fullSettings = parseSiteSettings({
      disabledHosts: [],
      customParameters: Array.from(
        { length: maximumCustomParameters },
        (_, index) => `tracker${index}`,
      ),
    });
    expect(customNameRefusal(fullSettings, "onemore", trackingRuleData)).toBe(
      `Your list is full at ${maximumCustomParameters} names; remove one first.`,
    );
  });

  it("[DR-03] accepts a new valid name", () => {
    expect(customNameRefusal(defaultSiteSettings, "newtracker", trackingRuleData)).toBeUndefined();
  });
});
