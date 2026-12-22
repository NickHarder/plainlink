import { describe, expect, it } from "vitest";

import {
  isInsisting,
  isLetThrough,
  letThroughUpdate,
  maximumLetThroughRules,
  type RepeatedCleaning,
  ruleIdsOfTab,
  withCleaningNoted,
} from "../../src/core/insistence.ts";

/** Note cleanings of some addresses, one every so many milliseconds. */
function notedAfter(cleanUrls: readonly string[], stepMilliseconds: number): RepeatedCleaning {
  let noted: RepeatedCleaning | undefined;
  cleanUrls.forEach((cleanUrl, index) => {
    noted = withCleaningNoted(noted, cleanUrl, index * stepMilliseconds);
  });
  if (noted === undefined) throw new Error("give at least one address");
  return noted;
}

const page = "https://loop.example/p";

describe("insistence", () => {
  it("[DR-03] sees one page cleaned four times in a row, whatever its other parameters", () => {
    expect(isInsisting(notedAfter([page, page, page], 20))).toBe(false);
    expect(isInsisting(notedAfter([page, `${page}?t=1`, `${page}?t=2`, `${page}?t=3`], 20))).toBe(
      true,
    );
  });

  it("[DR-03] takes no notice of different pages, or of one opened now and then", () => {
    const pages = ["a", "b", "a", "b", "a", "b"].map((name) => `https://shop.example/${name}`);
    expect(isInsisting(notedAfter(pages, 20))).toBe(false);
    expect(isInsisting(notedAfter([page, page, page, page, page], 4_000))).toBe(false);
  });

  it("[DR-03] lets one site through in one tab, pages only", () => {
    const { addRules = [], removeRuleIds } = letThroughUpdate([], 7, "loop.example");
    expect(removeRuleIds).toEqual([]);
    expect(addRules).toHaveLength(1);
    expect(addRules[0]?.condition).toEqual({
      resourceTypes: ["main_frame"],
      requestDomains: ["loop.example"],
      tabIds: [7],
    });
    expect(isLetThrough(addRules, 7, "loop.example")).toBe(true);
    expect(isLetThrough(addRules, 8, "loop.example")).toBe(false);
    expect(isLetThrough(addRules, 7, "other.example")).toBe(false);
    expect(ruleIdsOfTab(addRules, 7)).toEqual([addRules[0]?.id]);
    expect(ruleIdsOfTab(addRules, 8)).toEqual([]);
  });

  it("[GR-01] holds a set number of rules, however many hosts insist", () => {
    let rules: chrome.declarativeNetRequest.Rule[] = [];
    for (let host = 0; host < maximumLetThroughRules + 20; host += 1) {
      const update = letThroughUpdate(rules, 7, `h${host}.example`);
      rules = [
        ...rules.filter((rule) => !update.removeRuleIds?.includes(rule.id)),
        ...(update.addRules ?? []),
      ];
    }
    expect(rules).toHaveLength(maximumLetThroughRules);
    expect(new Set(rules.map((rule) => rule.id)).size).toBe(maximumLetThroughRules);
    expect(isLetThrough(rules, 7, `h${maximumLetThroughRules + 19}.example`)).toBe(true);
  });
});
