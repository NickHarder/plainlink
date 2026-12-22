/** Paid Link: which links earn the writer a commission, and which must never be marked. */
import { describe, expect, it } from "vitest";

import {
  affiliateProgramOf,
  paidProgramOfLink,
  summarizePaidLinks,
  withPaidLinkCounted,
} from "../../src/core/paid-link.ts";
import { affiliatePrograms } from "../../src/rules/affiliate-programs.ts";

const sponsoredLabel = "Marked sponsored by this site";

describe("affiliateProgramOf", () => {
  it.each([
    ["https://www.amazon.com/dp/B0ABCDEFGH?tag=bestpicks-20", "Amazon Associates"],
    [
      "https://www.amazon.co.uk/Some-Thing/dp/B0ABCDEFGH/?tag=x-21&linkCode=ll1",
      "Amazon Associates",
    ],
    ["https://amzn.to/3xYzAbC", "Amazon Associates"],
    ["https://www.ebay.com/itm/1234?campid=5338000000&mkevt=1", "eBay Partner Network"],
    ["https://rover.ebay.com/rover/1/711-53200-19255-0/1?mpre=x", "eBay Partner Network"],
    ["https://apps.apple.com/us/app/id123?at=1001lsg", "Apple Services Performance Partners"],
    ["https://go.skimresources.com/?id=1X2&url=https%3A%2F%2Fshop.example%2F", "Skimlinks"],
    ["https://go.redirectingat.com/?id=1X2&url=https%3A%2F%2Fshop.example%2F", "Skimlinks"],
    ["https://redirect.viglink.com/?key=abc&u=https%3A%2F%2Fshop.example", "Sovrn Commerce"],
    ["https://bestbuy.7tiv.net/c/123/456/789", "Impact"],
    ["https://homedepot.sjv.io/c/123/456/789", "Impact"],
    ["https://goto.walmart.com/c/123/456/789?u=https%3A%2F%2Fwww.walmart.com", "Impact"],
    ["https://www.anrdoezrs.net/click-123-456", "CJ"],
    ["https://www.jdoqocy.com/click-123-456", "CJ"],
    ["https://click.linksynergy.com/deeplink?id=abc&mid=1", "Rakuten Advertising"],
    ["https://shareasale.com/r.cfm?b=1&u=2&m=3", "ShareASale"],
    ["https://www.awin1.com/cread.php?awinmid=1&awinaffid=2", "Awin"],
    ["https://prf.hn/click/camref:abc", "Partnerize"],
    ["https://www.pntra.com/t/abc", "Pepperjam"],
    ["https://track.flexlinkspro.com/g.ashx?foid=1", "FlexOffers"],
    ["https://geni.us/abc", "Geniuslink"],
    ["https://rstyle.me/+abc", "LTK"],
    ["https://howl.me/abc", "Howl"],
  ])("[paid-link] knows %s pays through %s", (url, programName) => {
    expect(affiliateProgramOf(url)).toBe(programName);
  });

  it("[paid-link] finds the program behind a redirect Plainlink unwraps", () => {
    const wrapped = `https://www.google.com/url?q=${encodeURIComponent(
      "https://www.amazon.com/dp/B0ABCDEFGH?tag=bestpicks-20",
    )}`;
    expect(affiliateProgramOf(wrapped)).toBe("Amazon Associates");
  });

  it.each([
    ["an Amazon link without a tag", "https://www.amazon.com/dp/B0ABCDEFGH"],
    ["an Amazon link with an empty tag", "https://www.amazon.com/dp/B0ABCDEFGH?tag="],
    ["a lookalike host", "https://notamazon.com/dp/B0ABCDEFGH?tag=x-20"],
    ["a host that only ends with a program's name", "https://mygeni.us/abc"],
    ["an eBay link without campid", "https://www.ebay.com/itm/1234"],
    ["`tag` on a host that is not a store", "https://blog.example/post?tag=shoes"],
    ["an Apple link without at", "https://apps.apple.com/us/app/id123"],
    ["a plain shop", "https://shop.example/product/1"],
    ["not a web link", "mailto:someone@example.com"],
    ["not a link at all", "hello"],
  ])("[paid-link] never marks %s", (_description, url) => {
    expect(affiliateProgramOf(url)).toBeUndefined();
  });

  it("[paid-link] names a source for every program, and no host twice", () => {
    const everyHost = affiliatePrograms.flatMap((program) => [
      ...program.clickHosts,
      ...program.storeHosts,
    ]);
    expect(new Set(everyHost).size).toBe(everyHost.length);
    for (const program of affiliatePrograms) {
      expect(program.source.length).toBeGreaterThan(10);
      expect(program.clickHosts.length + program.storeHosts.length).toBeGreaterThan(0);
      expect(program.storeHosts.length === 0 || program.idParameterNames.length > 0).toBe(true);
    }
  });
});

describe("paidProgramOfLink", () => {
  it("[paid-link] never marks a link to the page's own site", () => {
    expect(
      paidProgramOfLink(
        {
          url: "https://www.amazon.com/dp/B0ABCDEFGH?tag=x-20",
          relTokens: ["sponsored"],
          pageHostname: "amazon.com",
        },
        sponsoredLabel,
      ),
    ).toBeUndefined();
  });

  it("[paid-link] marks a link the page labels rel=sponsored", () => {
    expect(
      paidProgramOfLink(
        {
          url: "https://shop.example/x",
          relTokens: ["nofollow", "sponsored"],
          pageHostname: "blog.example",
        },
        sponsoredLabel,
      ),
    ).toBe(sponsoredLabel);
  });

  it("[paid-link] prefers the program's own name to the page's label", () => {
    expect(
      paidProgramOfLink(
        { url: "https://amzn.to/abc", relTokens: ["sponsored"], pageHostname: "blog.example" },
        sponsoredLabel,
      ),
    ).toBe("Amazon Associates");
  });

  it("[paid-link] leaves an ordinary link alone", () => {
    expect(
      paidProgramOfLink(
        { url: "https://shop.example/x", relTokens: ["nofollow"], pageHostname: "blog.example" },
        sponsoredLabel,
      ),
    ).toBeUndefined();
  });
});

describe("summarizePaidLinks", () => {
  it("[paid-link] totals the counts, most links first", () => {
    const counts = withPaidLinkCounted(
      withPaidLinkCounted(withPaidLinkCounted({}, "Skimlinks"), "Amazon Associates"),
      "Amazon Associates",
    );
    expect(summarizePaidLinks(counts)).toEqual({
      totalCount: 3,
      programs: [
        { name: "Amazon Associates", count: 2 },
        { name: "Skimlinks", count: 1 },
      ],
    });
  });

  it("[paid-link] ignores counts that are not whole positive numbers", () => {
    expect(summarizePaidLinks({ A: -1, B: 0.5, C: 2 })).toEqual({
      totalCount: 2,
      programs: [{ name: "C", count: 2 }],
    });
  });
});

describe("a link through the page's own redirect", () => {
  const throughYouTube = (target: string): string | undefined =>
    paidProgramOfLink(
      {
        url: `https://www.youtube.com/redirect?event=video_description&q=${encodeURIComponent(target)}`,
        relTokens: [],
        pageHostname: "www.youtube.com",
      },
      "Sponsored",
    );

  // Regression (2026-12-22): the redirect's host is the page's, so no YouTube link was ever marked.
  it("is judged by where it goes", () => {
    expect(throughYouTube("https://amzn.to/3xYzAbC")).toBe("Amazon Associates");
    expect(throughYouTube("https://maker.example/about")).toBeUndefined();
    expect(throughYouTube("https://www.youtube.com/@maker")).toBeUndefined();
  });
});
