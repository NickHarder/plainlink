/** The settings read back from storage: only valid hosts survive, and a site toggles on and off. */
import { describe, expect, it } from "vitest";

import {
  defaultSiteSettings,
  isSiteOff,
  keptParameterNamesOn,
  maximumHostsWithSettings,
  parseSiteSettings,
  sitesMakingHostOff,
  withParameterDropped,
  withParameterKept,
  withSiteOff,
  withSiteOn,
} from "../../src/core/settings.ts";

describe("parseSiteSettings", () => {
  it("[DR-03] reads stored settings back", () => {
    expect(parseSiteSettings({ disabledHosts: ["news.example"] })).toEqual({
      disabledHosts: ["news.example"],
      keptParameters: {},
      customParameters: [],
    });
    expect(
      parseSiteSettings({ disabledHosts: [], keptParameters: { "www.youtube.com": ["si"] } }),
    ).toEqual({
      disabledHosts: [],
      keptParameters: { "www.youtube.com": ["si"] },
      customParameters: [],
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
    ).toEqual({
      disabledHosts: ["news.example", "ok.example"],
      keptParameters: {},
      customParameters: [],
    });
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

describe("withParameterKept and withParameterDropped", () => {
  it("[DR-03] keeps a name on a site, once, and drops it again", () => {
    const keptSettings = withParameterKept(
      withParameterKept(defaultSiteSettings, "WWW.YouTube.com", "si"),
      "www.youtube.com",
      "si",
    );
    expect(keptParameterNamesOn(keptSettings, "www.youtube.com")).toEqual(["si"]);
    expect(keptParameterNamesOn(keptSettings, "music.www.youtube.com")).toEqual(["si"]);
    expect(keptParameterNamesOn(keptSettings, "youtube.com")).toEqual([]);
    const droppedSettings = withParameterDropped(keptSettings, "www.youtube.com", "si");
    expect(keptParameterNamesOn(droppedSettings, "www.youtube.com")).toEqual([]);
    expect(droppedSettings.keptParameters).toEqual({});
  });

  it.each(["", "a b", "a&b", "a=b", "a#b", "utm_*", "x".repeat(101)])(
    "[DR-03] refuses %j as a parameter name",
    (badName) => {
      expect(withParameterKept(defaultSiteSettings, "news.example", badName)).toBe(
        defaultSiteSettings,
      );
      expect(
        parseSiteSettings({ disabledHosts: [], keptParameters: { "news.example": [badName] } }),
      ).toEqual(defaultSiteSettings);
    },
  );

  it("[DR-03] counts sites off and sites with kept names together against the cap", () => {
    const manyHosts = Array.from({ length: maximumHostsWithSettings }, (_, i) => `h${i}.example`);
    const fullSettings = parseSiteSettings({ disabledHosts: manyHosts, keptParameters: {} });
    expect(withParameterKept(fullSettings, "one-more.example", "si")).toBe(fullSettings);
    const overfull = parseSiteSettings({
      disabledHosts: manyHosts,
      keptParameters: { "one-more.example": ["si"] },
    });
    expect(overfull.keptParameters).toEqual({});
  });
});

describe("withSiteOn from a subdomain", () => {
  it("[DR-03] turns on the site that made a subdomain off, so the switch always works", () => {
    const offSettings = withSiteOff(defaultSiteSettings, "example.com");
    expect(isSiteOff(offSettings, "www.example.com")).toBe(true);
    const onSettings = withSiteOn(offSettings, "www.example.com");
    expect(isSiteOff(onSettings, "www.example.com")).toBe(false);
    expect(isSiteOff(onSettings, "example.com")).toBe(false);
  });

  it("[DR-03] names the sites that make a host off", () => {
    const offSettings = withSiteOff(defaultSiteSettings, "example.com");
    expect(sitesMakingHostOff(offSettings, "www.example.com")).toEqual(["example.com"]);
    expect(sitesMakingHostOff(offSettings, "other.example")).toEqual([]);
  });
});
