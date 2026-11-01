/** EC-07: what the popup shows, from the tab, its access, its tally and the site's switch. */
import { describe, expect, it } from "vitest";

import { buildPopupView } from "../../src/core/popup-view.ts";
import { emptyTabTally } from "../../src/core/tally.ts";

const twoCleanings = {
  cleanings: [
    { host: "shop.example", removed: ["utm_source", "fbclid"], atMilliseconds: 1 },
    { host: "shop.example", removed: ["utm_source"], atMilliseconds: 2 },
  ],
};

describe("buildPopupView", () => {
  it("[DR-02] counts the links cleaned and lists each removed name with how often", () => {
    const view = buildPopupView({
      tabUrl: "https://shop.example/p",
      hasHostAccess: true,
      tally: twoCleanings,
      isSiteOff: false,
    });
    expect(view.kind).toBe("cleaning");
    expect(view.cleanedLinkCount).toBe(2);
    expect(view.removedNames).toEqual([
      { name: "utm_source", count: 2 },
      { name: "fbclid", count: 1 },
    ]);
    expect(view.siteHost).toBe("shop.example");
  });

  it("[DR-02] says so when the site is not allowed, instead of a count", () => {
    const view = buildPopupView({
      tabUrl: "https://shop.example/p",
      hasHostAccess: false,
      tally: emptyTabTally,
      isSiteOff: false,
    });
    expect(view.kind).toBe("no-site-access");
    expect(view.siteHost).toBe("shop.example");
  });

  it.each(["chrome://extensions/", "about:blank", "file:///home/x.html", ""])(
    "[DR-02] says it does not run on %j",
    (tabUrl) => {
      const view = buildPopupView({
        tabUrl,
        hasHostAccess: false,
        tally: emptyTabTally,
        isSiteOff: false,
      });
      expect(view.kind).toBe("not-a-web-page");
    },
  );

  it("[DR-03] shows the site as off when it is", () => {
    const view = buildPopupView({
      tabUrl: "https://shop.example/p",
      hasHostAccess: true,
      tally: twoCleanings,
      isSiteOff: true,
    });
    expect(view.kind).toBe("site-off");
  });
});
