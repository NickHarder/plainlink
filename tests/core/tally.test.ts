/** EC-07: the per-tab tally counts a cleaning only when the browser's redirect agrees with the core. */
import { describe, expect, it } from "vitest";

import { emptyTabTally, maximumCleaningsKept, recordRedirect } from "../../src/core/tally.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

const atMilliseconds = 1_000;

describe("recordRedirect", () => {
  it("[DR-02] records the host and the removed names when the redirect is the clean URL", () => {
    const tally = recordRedirect(
      emptyTabTally,
      {
        url: "https://shop.example/p?id=7&utm_source=news&fbclid=x",
        redirectUrl: "https://shop.example/p?id=7",
      },
      trackingRuleData,
      atMilliseconds,
    );
    expect(tally.cleanings).toEqual([
      { host: "shop.example", removed: ["utm_source", "fbclid"], atMilliseconds },
    ]);
    expect(tally.cleanedLinkCount).toBe(1);
  });

  it("[DR-02] counts nothing when the redirect is not what cleanUrl returns", () => {
    const tally = recordRedirect(
      emptyTabTally,
      { url: "https://shop.example/p?utm_source=news", redirectUrl: "https://login.example/" },
      trackingRuleData,
      atMilliseconds,
    );
    expect(tally).toBe(emptyTabTally);
  });

  it("[DR-02] counts nothing for a redirect that removed nothing", () => {
    const tally = recordRedirect(
      emptyTabTally,
      { url: "http://shop.example/p?id=7", redirectUrl: "https://shop.example/p?id=7" },
      trackingRuleData,
      atMilliseconds,
    );
    expect(tally).toBe(emptyTabTally);
  });

  it("[DR-02] keeps only the newest cleanings", () => {
    const cleanRedirect = {
      url: "https://shop.example/p?utm_source=news",
      redirectUrl: "https://shop.example/p",
    };
    const fullTally = Array.from({ length: maximumCleaningsKept + 5 }, (_, index) => index).reduce(
      (runningTally, index) => recordRedirect(runningTally, cleanRedirect, trackingRuleData, index),
      emptyTabTally,
    );
    expect(fullTally.cleanings).toHaveLength(maximumCleaningsKept);
    // The count keeps growing past the list's cap: the button shows every cleaning on the tab.
    expect(fullTally.cleanedLinkCount).toBe(maximumCleaningsKept + 5);
    expect(fullTally.cleanings.at(-1)?.atMilliseconds).toBe(maximumCleaningsKept + 4);
  });
});
