/** UC-08, UC-09: Amazon product links cut to /dp/<id>, AMP pages skipped to the publisher. */
import { describe, expect, it } from "vitest";

import { rewriteLink } from "../../src/core/rewrite.ts";
import { defaultSiteSettings, withSiteOff } from "../../src/core/settings.ts";
import { trackingRuleData } from "../../src/rules/data.ts";

const forCopy = { honourSitesOff: false };
const forPage = { honourSitesOff: true };

describe("rewriteLink: Amazon product links", () => {
  it.each([
    [
      "https://www.amazon.com/Some-Long-Product-Name/dp/B08N5WRWNW/ref=sr_1_3?crid=2X&keywords=kettle&qid=1700&sr=8-3",
      "https://www.amazon.com/dp/B08N5WRWNW?crid=2X&keywords=kettle&qid=1700&sr=8-3",
    ],
    [
      "https://www.amazon.com/dp/B08N5WRWNW/ref=nav_logo?th=1&psc=1&ref_=ast",
      "https://www.amazon.com/dp/B08N5WRWNW?th=1&psc=1",
    ],
    [
      "https://www.amazon.co.uk/gp/product/B07XJ8C8F5/ref=ppx_yo_dt",
      "https://www.amazon.co.uk/dp/B07XJ8C8F5",
    ],
    ["https://amazon.de/Name/dp/3442467543", "https://amazon.de/dp/3442467543"],
    [
      "https://www.amazon.com/Name/dp/B08N5WRWNW/ref=x#customerReviews",
      "https://www.amazon.com/dp/B08N5WRWNW#customerReviews",
    ],
  ])("[DR-04] cuts %s to %s", (amazonUrl, expectedUrl) => {
    expect(rewriteLink(amazonUrl, trackingRuleData, defaultSiteSettings, forCopy)).toBe(
      expectedUrl,
    );
  });

  it.each([
    "https://www.amazon.com/dp/B08N5WRWNW",
    "https://www.amazon.com/dp/B08N5WRWNW?th=1",
    "https://www.amazon.com/s?k=kettle",
    "https://www.amazon.com/gp/cart/view.html",
    "https://www.amazon.com/dp/notanasin1",
    "https://www.notamazon.com/Name/dp/B08N5WRWNW/ref=x",
  ])("[GR-01] leaves %s as it is", (untouchedUrl) => {
    expect(
      rewriteLink(untouchedUrl, trackingRuleData, defaultSiteSettings, forCopy),
    ).toBeUndefined();
  });

  it("[DR-03] leaves an Amazon link on a site turned off as it is, on a page", () => {
    const amazonOff = withSiteOff(defaultSiteSettings, "amazon.com");
    expect(
      rewriteLink(
        "https://www.amazon.com/Name/dp/B08N5WRWNW/ref=x",
        trackingRuleData,
        amazonOff,
        forPage,
      ),
    ).toBeUndefined();
  });
});

describe("rewriteLink: AMP pages", () => {
  it.each([
    [
      "https://www.google.com/amp/s/www.news.example/2026/11/story.amp.html?utm_source=amp",
      "https://www.news.example/2026/11/story.amp.html",
    ],
    [
      "https://www.google.com/amp/s/news.example/story?id=2#section-3",
      "https://news.example/story?id=2#section-3",
    ],
    [
      "https://www-news-example.cdn.ampproject.org/c/s/www.news.example/story?id=7&fbclid=x",
      "https://www.news.example/story?id=7",
    ],
    [
      "https://www-news-example.cdn.ampproject.org/v/s/www.news.example/story",
      "https://www.news.example/story",
    ],
  ])("[DR-04] skips %s to %s", (ampUrl, expectedUrl) => {
    expect(rewriteLink(ampUrl, trackingRuleData, defaultSiteSettings, forCopy)).toBe(expectedUrl);
  });

  it.each([
    "https://www.google.com/amp/s/",
    "https://www.google.com/amp/s/javascript:alert(1)",
    "https://www.google.com/search?q=amp",
    "https://cdn.ampproject.org/v0.js",
    "https://www-news-example.cdn.ampproject.org/i/s/www.news.example/image.png",
    // UC-09: the publisher's page must be https; the http forms are left (review of 2026-11-02).
    "https://www.google.com/amp/news.example/story",
    "https://www-news-example.cdn.ampproject.org/c/www.news.example/story",
  ])("[GR-01] refuses or leaves %s", (otherUrl) => {
    expect(rewriteLink(otherUrl, trackingRuleData, defaultSiteSettings, forCopy)).toBeUndefined();
  });

  it("[DR-04] goes through a wrapper to an AMP page to the publisher", () => {
    const wrappedAmp =
      "https://www.google.com/url?q=https%3A%2F%2Fwww.google.com%2Famp%2Fs%2Fnews.example%2Fstory%3Futm_source%3Dx";
    expect(rewriteLink(wrappedAmp, trackingRuleData, defaultSiteSettings, forCopy)).toBe(
      "https://news.example/story",
    );
  });
});
