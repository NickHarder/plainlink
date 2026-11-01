/** The settings read back from storage: only valid hosts survive, and a site toggles on and off. */
import { describe, expect, it } from "vitest";

import {
  defaultSiteSettings,
  isSiteOff,
  maximumHostsWithSettings,
  parseSiteSettings,
  withSiteOff,
  withSiteOn,
} from "../../src/core/settings.ts";

describe("parseSiteSettings", () => {
  it("[DR-03] reads stored settings back", () => {
    expect(parseSiteSettings({ disabledHosts: ["news.example"] })).toEqual({
      disabledHosts: ["news.example"],
    });
  });

  it.each([undefined, null, 7, "x", { disabledHosts: "news.example" }, { other: true }])(
    "[DR-03] falls back to the defaults for %j",
    (storedValue) => {
      expect(parseSiteSettings(storedValue)).toEqual(defaultSiteSettings);
    },
  );

  it("[DR-03] keeps only valid host names, lower-cased and once", () => {
    expect(
      parseSiteSettings({
        disabledHosts: ["News.Example", "news.example", "", "not a host", "a/b", "ok.example"],
      }),
    ).toEqual({ disabledHosts: ["news.example", "ok.example"] });
  });

  it("[DR-03] keeps at most the cap of hosts", () => {
    const manyHosts = Array.from(
      { length: maximumHostsWithSettings + 10 },
      (_, i) => `h${i}.example`,
    );
    expect(parseSiteSettings({ disabledHosts: manyHosts }).disabledHosts).toHaveLength(
      maximumHostsWithSettings,
    );
  });
});

describe("withSiteOff and withSiteOn", () => {
  it("[DR-03] turns a site off and on again", () => {
    const offSettings = withSiteOff(defaultSiteSettings, "news.example");
    expect(isSiteOff(offSettings, "news.example")).toBe(true);
    expect(isSiteOff(offSettings, "other.example")).toBe(false);
    expect(isSiteOff(withSiteOn(offSettings, "news.example"), "news.example")).toBe(false);
  });

  it("[DR-03] treats a subdomain of a site turned off as off, as the browser's rule does", () => {
    const offSettings = withSiteOff(defaultSiteSettings, "news.example");
    expect(isSiteOff(offSettings, "www.news.example")).toBe(true);
  });
});
