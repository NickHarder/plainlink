/**
 * The corpus: the product's quality bar (ARCHITECTURE.md, EC-01 and EC-02). Tracked URLs with the
 * clean URL each must become, and URLs that must come through byte for byte. The unit tests run it
 * through `cleanForSite`; the parity spec runs it through Chromium, so the two cannot disagree.
 */

/** A tracked URL, the URL it must become, and the names removed from it. */
export interface TrackedCase {
  readonly trackedUrl: string;
  readonly expectedCleanUrl: string;
  readonly expectedRemovedNames: readonly string[];
}

/** One case for each name of the rule data, plus the browser's own rewriting rules (DQ-03). */
export const trackedCases: readonly TrackedCase[] = [
  {
    trackedUrl: "https://news.example/story?utm_source=newsletter&id=7",
    expectedCleanUrl: "https://news.example/story?id=7",
    expectedRemovedNames: ["utm_source"],
  },
  {
    trackedUrl: "https://news.example/story?id=7&utm_medium=email&utm_campaign=fall",
    expectedCleanUrl: "https://news.example/story?id=7",
    expectedRemovedNames: ["utm_medium", "utm_campaign"],
  },
  {
    trackedUrl: "https://shop.example/p/42?utm_term=boots&utm_content=hero&size=9",
    expectedCleanUrl: "https://shop.example/p/42?size=9",
    expectedRemovedNames: ["utm_term", "utm_content"],
  },
  {
    trackedUrl: "https://shop.example/?utm_id=123&utm_source_platform=ads",
    expectedCleanUrl: "https://shop.example/",
    expectedRemovedNames: ["utm_id", "utm_source_platform"],
  },
  {
    trackedUrl:
      "https://shop.example/sale?utm_creative_format=video&utm_marketing_tactic=remarketing#top",
    expectedCleanUrl: "https://shop.example/sale#top",
    expectedRemovedNames: ["utm_creative_format", "utm_marketing_tactic"],
  },
  {
    trackedUrl: "https://blog.example/post?fbclid=IwAR0abc",
    expectedCleanUrl: "https://blog.example/post",
    expectedRemovedNames: ["fbclid"],
  },
  {
    trackedUrl: "https://store.example/item?gclid=Cj0KCQ&dclid=CJr1&color=red",
    expectedCleanUrl: "https://store.example/item?color=red",
    expectedRemovedNames: ["gclid", "dclid"],
  },
  {
    trackedUrl: "https://store.example/item?color=red&gbraid=0AAAA&wbraid=CkQK",
    expectedCleanUrl: "https://store.example/item?color=red",
    expectedRemovedNames: ["gbraid", "wbraid"],
  },
  {
    trackedUrl: "https://store.example/item?msclkid=a1b2c3&yclid=998877",
    expectedCleanUrl: "https://store.example/item",
    expectedRemovedNames: ["msclkid", "yclid"],
  },
  {
    trackedUrl: "https://news.example/issue/12?mc_cid=abc123&mc_eid=def456",
    expectedCleanUrl: "https://news.example/issue/12",
    expectedRemovedNames: ["mc_cid", "mc_eid"],
  },
  {
    trackedUrl: "https://photos.example/p/xyz/?igshid=MzRlODBiNWFlZA==",
    expectedCleanUrl: "https://photos.example/p/xyz/",
    expectedRemovedNames: ["igshid"],
  },
  {
    trackedUrl: "https://blog.example/post?_hsenc=p2ANqtz&_hsmi=12345&page=2",
    expectedCleanUrl: "https://blog.example/post?page=2",
    expectedRemovedNames: ["_hsenc", "_hsmi"],
  },
  {
    trackedUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=AbCdEf&t=42",
    expectedCleanUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42",
    expectedRemovedNames: ["si"],
  },
  {
    trackedUrl: "https://youtu.be/dQw4w9WgXcQ?si=AbCdEf&utm_source=share",
    expectedCleanUrl: "https://youtu.be/dQw4w9WgXcQ",
    expectedRemovedNames: ["si", "utm_source"],
  },
  {
    trackedUrl: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=a1b2c3d4",
    expectedCleanUrl: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
    expectedRemovedNames: ["si"],
  },
  {
    trackedUrl: "https://www.amazon.com/dp/B000000000?ref_=nav_logo&th=1",
    expectedCleanUrl: "https://www.amazon.com/dp/B000000000?th=1",
    expectedRemovedNames: ["ref_"],
  },
  {
    trackedUrl: "https://shop.example/item?ttclid=E.C.P.abc&twclid=2-xyz&color=red",
    expectedCleanUrl: "https://shop.example/item?color=red",
    expectedRemovedNames: ["ttclid", "twclid"],
  },
  {
    trackedUrl: "https://shop.example/item?epik=dj0yJnU9&li_fat_id=9f3c&size=9",
    expectedCleanUrl: "https://shop.example/item?size=9",
    expectedRemovedNames: ["epik", "li_fat_id"],
  },
  {
    trackedUrl: "https://news.example/issue/3?mkt_tok=MTM4LUVZTi05&page=2",
    expectedCleanUrl: "https://news.example/issue/3?page=2",
    expectedRemovedNames: ["mkt_tok"],
  },
  {
    trackedUrl: "https://blog.example/post?__hstc=1.2.3&__hssc=4.5&__hsfp=678",
    expectedCleanUrl: "https://blog.example/post",
    expectedRemovedNames: ["__hstc", "__hssc", "__hsfp"],
  },
  {
    trackedUrl: "https://store.example/p/1?_gl=1*abc*_ga*MTIz&srsltid=AfmBOo",
    expectedCleanUrl: "https://store.example/p/1",
    expectedRemovedNames: ["_gl", "srsltid"],
  },
  {
    trackedUrl: "https://news.example/story?oly_enc_id=1234&oly_anon_id=5678&id=9",
    expectedCleanUrl: "https://news.example/story?id=9",
    expectedRemovedNames: ["oly_enc_id", "oly_anon_id"],
  },
  {
    trackedUrl: "https://shop.example/welcome?vero_id=42&vero_conv=abc",
    expectedCleanUrl: "https://shop.example/welcome",
    expectedRemovedNames: ["vero_id", "vero_conv"],
  },
  {
    trackedUrl: "https://www.linkedin.com/jobs/view/123?trk=public_jobs&refId=abc",
    expectedCleanUrl: "https://www.linkedin.com/jobs/view/123?refId=abc",
    expectedRemovedNames: ["trk"],
  },
  {
    trackedUrl: "https://ex.example/a?q=a+b&x=%2F%3F%26&e=&f&utm_source=x&z=%E2%82%AC",
    expectedCleanUrl: "https://ex.example/a?q=a+b&x=%2F%3F%26&e=&f=&z=%E2%82%AC",
    expectedRemovedNames: ["utm_source"],
  },
  {
    trackedUrl: "https://ex.example/a?id=1&fbclid=abc;k=v",
    expectedCleanUrl: "https://ex.example/a?id=1",
    expectedRemovedNames: ["fbclid"],
  },
];

/** URLs that carry no listed name where they are, and must come through byte for byte. */
export const mustNotTouchUrls: readonly string[] = [
  "https://api.github.com/repos/o/r/contents/README.md?ref=main",
  "https://app.example/callback?code=abc123&state=xyz",
  "https://blog.example/?s=utm_source",
  "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90",
  "https://www.youtube.com/embed/dQw4w9WgXcQ?start=30",
  "https://login.example/?next=%2Fhome%3Futm_source%3Dnews",
  "https://shop.example/item?id=7&color=red#reviews",
  "https://files.example/doc.pdf?X-Amz-Signature=abc&X-Amz-Expires=300",
  "https://search.example/find?q=gclid+meaning",
  "https://ex.example/a?UTM_SOURCE=x&id=7",
  "https://ex.example/a?utm%5Fsource=x&id=7",
  "https://ex.example/a?flag&id=7",
  "https://music.example/track?si=keep-me-off-spotify",
  "https://ex.example/a#utm_source=x",
  "https://shop.example/track?trk=parcel-42",
];

/**
 * Names that carry function somewhere (DQ-04): none may ever be on the global list, since removing
 * them everywhere would change where pages go.
 */
export const functionalParameterNames: readonly string[] = [
  "ref",
  "code",
  "state",
  "s",
  "t",
  "start",
  "id",
  "q",
  "v",
  "page",
  "si",
  "ref_",
  "trk",
];
