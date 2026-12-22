/** The page's address in trackers' reports: which are cut to the site, and what is left alone. */
import { describe, expect, it } from "vitest";

import { productOfTrimmedReport, untrimmedReportPattern } from "../../src/core/page-address.ts";
import { addressCollectors } from "../../src/rules/address-collectors.ts";

const pageAddress = encodeURIComponent("https://shop.example/orders/hiv-test?order=4411#top");
const earlierAddress = encodeURIComponent("https://shop.example/search?q=hiv+test");
const site = encodeURIComponent("https://shop.example");

/** Follow the redirects the browser's rules would make, one address at a time. */
function trimmed(reportUrl: string): string {
  let currentUrl = reportUrl;
  for (let turn = 0; turn < 10; turn += 1) {
    const nextUrl = addressCollectors
      .filter((collector) =>
        collector.hosts.some((host) => new URL(reportUrl).hostname.endsWith(host)),
      )
      .map((collector) =>
        currentUrl.replace(new RegExp(untrimmedReportPattern(collector), "i"), "$1$2"),
      )
      .find((candidateUrl) => candidateUrl !== currentUrl);
    if (nextUrl === undefined) {
      return currentUrl;
    }
    currentUrl = nextUrl;
  }
  throw new Error(`The trimming of ${reportUrl} never ends; it would loop in the browser.`);
}

describe("untrimmedReportPattern", () => {
  // Each address is as the tracker's own script wrote it on 2026-12-22, shortened.
  it.each([
    ["https://www.google-analytics.com/g/collect?v=2&tid=G-1&dl=PAGE&dr=EARLIER&en=page_view"],
    ["https://region1.google-analytics.com/g/collect?v=2&dl=PAGE"],
    ["https://region1.analytics.google.com/g/s/collect?v=2&dl=PAGE&en=scroll"],
    ["https://www.google.com/ccm/collect?rcb=5&dl=PAGE&dr=EARLIER&fmt=8"],
    ["https://pagead2.googlesyndication.com/ccm/collect?rcb=1&dl=PAGE&dr=EARLIER"],
    ["https://www.google.com/rmkt/collect/123/?random=1&url=PAGE&ref=EARLIER&rcb=5"],
    [
      "https://googleads.g.doubleclick.net/pagead/viewthroughconversion/1/?fmt=4&url=PAGE&ref=EARLIER",
    ],
    ["https://www.googleadservices.com/pagead/conversion/1/?fmt=7&url=PAGE&ref=EARLIER&label=a"],
    ["https://www.facebook.com/tr/?id=1&ev=PageView&dl=PAGE&rl=EARLIER&if=false"],
    ["https://www.facebook.com/tr?id=1&dl=PAGE"],
    ["https://mc.yandex.com/watch/1?wmode=7&page-url=PAGE&page-ref=EARLIER&charset=utf-8"],
    ["https://mc.yandex.ru/clmap/1?page-url=PAGE&pointer-click=1"],
    ["https://bat.bing.com/action/0?ti=5&tl=T&p=PAGE&r=EARLIER&lt=187"],
  ])("[GR-01] cuts both addresses in %s to the site and keeps the rest", (template) => {
    const written = template.replace("PAGE", pageAddress).replace("EARLIER", earlierAddress);
    expect(trimmed(written)).toBe(template.replace("PAGE", site).replace("EARLIER", site));
  });

  it("[GR-01] cuts an address written without percent signs, a port and lower-case escapes", () => {
    const reportStart = "https://www.facebook.com/tr/?id=1&dl=";
    expect(trimmed(`${reportStart}https://shop.example/a/b?c=d&if=false`)).toBe(
      `${reportStart}https://shop.example&if=false`,
    );
    expect(trimmed(`${reportStart}http%3a%2f%2fshop.example%3a8080%2fa`)).toBe(
      `${reportStart}http%3a%2f%2fshop.example`,
    );
  });

  it.each([
    ["a sign-in that returns to a page", `https://www.google.com/signin?url=${pageAddress}`],
    ["a like button", `https://www.facebook.com/plugins/like.php?href=${pageAddress}`],
    ["a path that only starts alike", `https://www.facebook.com/trade/?dl=${pageAddress}`],
    ["a report with no address", "https://www.google-analytics.com/g/collect?v=2&en=scroll"],
    ["a report already cut", `https://www.facebook.com/tr/?id=1&dl=${site}&rl=&if=false`],
  ])("[GR-01] leaves %s alone", (_what, url) => {
    expect(trimmed(url)).toBe(url);
  });
});

describe("productOfTrimmedReport", () => {
  const reportUrl = `https://www.facebook.com/tr/?id=1&dl=${pageAddress}`;

  it("[NS-01] names the product of a trimmed report", () => {
    expect(productOfTrimmedReport(reportUrl, `https://www.facebook.com/tr/?id=1&dl=${site}`)).toBe(
      "Meta Pixel",
    );
  });

  it.each([
    ["another redirect", reportUrl, "https://www.facebook.com/tr/?id=2"],
    ["the same address", reportUrl, reportUrl],
    ["another host", "https://notfacebook.com/tr/?dl=x", "https://notfacebook.com/tr/"],
    ["no address", "", ""],
  ])("[NS-01] names nobody for %s", (_what, url, redirectUrl) => {
    expect(productOfTrimmedReport(url, redirectUrl)).toBeUndefined();
  });
});
