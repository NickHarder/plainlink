/** `cleanUrl`, the pure core: what it removes from a URL and what it leaves, byte for byte. */
import { describe, expect, it } from "vitest";

import { browserQueryStyle, cleanUrl } from "../src/core/clean-url.ts";
import { globalTrackingParameterNames } from "../src/rules/data.ts";

describe("cleanUrl", () => {
  it("[NS-01] removes utm_source and keeps the other parameters", () => {
    const cleaned = cleanUrl("https://ex.com/a?utm_source=x&id=7", globalTrackingParameterNames);
    expect(cleaned).toEqual({ url: "https://ex.com/a?id=7", removed: ["utm_source"] });
  });

  it("[DR-01] drops the question mark when nothing is left, and keeps the fragment", () => {
    const cleaned = cleanUrl("https://ex.com/a?utm_source=x#frag", globalTrackingParameterNames);
    expect(cleaned).toEqual({ url: "https://ex.com/a#frag", removed: ["utm_source"] });
  });

  it("[DR-01] writes a bare name as name= when it removes something, as the browser does", () => {
    const cleaned = cleanUrl("https://ex.com/a?f&utm_source=x", globalTrackingParameterNames);
    expect(cleaned).toEqual({ url: "https://ex.com/a?f=", removed: ["utm_source"] });
  });

  it("[DR-01] removes every repeat of a name, and names it once", () => {
    const cleaned = cleanUrl(
      "https://ex.com/a?utm_source=a&utm_source=b&id=1",
      globalTrackingParameterNames,
    );
    expect(cleaned).toEqual({ url: "https://ex.com/a?id=1", removed: ["utm_source"] });
  });

  it.each([
    "https://ex.com/a?id=7",
    "https://ex.com/a?f&id=7",
    "https://ex.com/a?UTM_SOURCE=x&id=7",
    "https://ex.com/a?utm%5Fsource=x&id=7",
    "https://ex.com/a?next=%2Fb%3Futm_source%3Dx&id=2",
    "https://ex.com/a#utm_source=x",
  ])("[GR-01] leaves %s exactly as it was", (untouchedUrl) => {
    expect(cleanUrl(untouchedUrl, globalTrackingParameterNames)).toEqual({
      url: untouchedUrl,
      removed: [],
    });
  });
});

describe("cleanUrl in Firefox's style", () => {
  it("[DR-01] leaves a bare name bare when it removes something, as Firefox does", () => {
    const cleaned = cleanUrl("https://ex.com/a?f&utm_source=x", globalTrackingParameterNames, {
      rewritesBareNames: false,
    });
    expect(cleaned).toEqual({ url: "https://ex.com/a?f", removed: ["utm_source"] });
  });

  it("[DR-01] defaults to the style of the browser it was built for, Chrome outside a build", () => {
    expect(browserQueryStyle).toEqual({ rewritesBareNames: true });
  });
});
