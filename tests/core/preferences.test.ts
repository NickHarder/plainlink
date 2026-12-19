/** The preferences: pause everywhere and the count on the toolbar button, both off by default. */
import { describe, expect, it } from "vitest";

import { buildDynamicRules } from "../../src/core/dnr-rules.ts";
import { defaultPreferences, parsePreferences } from "../../src/core/preferences.ts";
import { defaultSiteSettings } from "../../src/core/settings.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

describe("parsePreferences", () => {
  it("[DR-03] reads stored preferences back", () => {
    expect(
      parsePreferences({ isPaused: true, showsCountOnButton: true, marksPaidLinks: false }),
    ).toEqual({
      isPaused: true,
      showsCountOnButton: true,
      marksPaidLinks: false,
    });
  });

  it("[paid-link] keeps preferences stored before Paid Link, with the marks on", () => {
    expect(parsePreferences({ isPaused: true, showsCountOnButton: true })).toEqual({
      isPaused: true,
      showsCountOnButton: true,
      marksPaidLinks: true,
    });
  });

  it.each([undefined, null, 7, { isPaused: "yes" }, { other: true }])(
    "[DR-03] falls back to the defaults for %j",
    (storedValue) => {
      expect(parsePreferences(storedValue)).toEqual(defaultPreferences);
    },
  );

  it("[DR-03] has cleaning on, no count on the button and paid links marked by default", () => {
    expect(defaultPreferences).toEqual({
      isPaused: false,
      showsCountOnButton: false,
      marksPaidLinks: true,
    });
  });
});

describe("buildDynamicRules while paused", () => {
  it("[DR-03] writes no rule at all, so nothing is cleaned anywhere", () => {
    expect(
      buildDynamicRules(trackingRuleData, defaultSiteSettings, {
        ...defaultPreferences,
        isPaused: true,
      }),
    ).toEqual([]);
    expect(
      buildDynamicRules(trackingRuleData, defaultSiteSettings, defaultPreferences).length,
    ).toBeGreaterThan(0);
  });
});
