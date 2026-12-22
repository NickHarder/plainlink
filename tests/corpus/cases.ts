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
  // Each name added on 2026-12-22, beside something its site needs, such as a writer's commission.
  {
    trackedUrl:
      "https://shop.example/p?utm_name=x0&utm_social=x1&utm_social-type=x2&utm_brand=x3&utm_cid=x4&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: ["utm_name", "utm_social", "utm_social-type", "utm_brand", "utm_cid"],
  },
  {
    trackedUrl:
      "https://shop.example/p?utm_reader=x0&utm_referrer=x1&utm_viz_id=x2&utm_pubreferrer=x3&utm_swu=x4&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: [
      "utm_reader",
      "utm_referrer",
      "utm_viz_id",
      "utm_pubreferrer",
      "utm_swu",
    ],
  },
  {
    trackedUrl:
      "https://shop.example/p?gclsrc=x0&gad_source=x1&gad_campaignid=x2&ysclid=x3&_openstat=x4&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: ["gclsrc", "gad_source", "gad_campaignid", "ysclid", "_openstat"],
  },
  {
    trackedUrl:
      "https://shop.example/p?fb_action_ids=x0&fb_action_types=x1&fb_source=x2&fb_ref=x3&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: ["fb_action_ids", "fb_action_types", "fb_source", "fb_ref"],
  },
  {
    trackedUrl:
      "https://shop.example/p?hsa_acc=x0&hsa_cam=x1&hsa_grp=x2&hsa_ad=x3&hsa_src=x4&hsa_tgt=x5&hsa_kw=x6&hsa_mt=x7&hsa_net=x8&hsa_ver=x9&hsCtaTracking=x10&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: [
      "hsa_acc",
      "hsa_cam",
      "hsa_grp",
      "hsa_ad",
      "hsa_src",
      "hsa_tgt",
      "hsa_kw",
      "hsa_mt",
      "hsa_net",
      "hsa_ver",
      "hsCtaTracking",
    ],
  },
  {
    trackedUrl:
      "https://shop.example/p?mc_tc=x0&ml_subscriber=x1&ml_subscriber_hash=x2&_kx=x3&_bhlid=x4&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: ["mc_tc", "ml_subscriber", "ml_subscriber_hash", "_kx", "_bhlid"],
  },
  {
    trackedUrl:
      "https://shop.example/p?bsft_clkid=x0&bsft_eid=x1&bsft_mid=x2&bsft_uid=x3&wickedid=x4&rb_clickid=x5&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: [
      "bsft_clkid",
      "bsft_eid",
      "bsft_mid",
      "bsft_uid",
      "wickedid",
      "rb_clickid",
    ],
  },
  {
    trackedUrl: "https://shop.example/p?rdt_cid=x0&ScCid=x1&s_kwcid=x2&ef_id=x3&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: ["rdt_cid", "ScCid", "s_kwcid", "ef_id"],
  },
  {
    trackedUrl:
      "https://shop.example/p?mtm_campaign=x0&mtm_source=x1&mtm_medium=x2&mtm_keyword=x3&mtm_content=x4&mtm_cid=x5&mtm_group=x6&mtm_placement=x7&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: [
      "mtm_campaign",
      "mtm_source",
      "mtm_medium",
      "mtm_keyword",
      "mtm_content",
      "mtm_cid",
      "mtm_group",
      "mtm_placement",
    ],
  },
  {
    trackedUrl:
      "https://shop.example/p?pk_campaign=x0&pk_source=x1&pk_medium=x2&pk_keyword=x3&pk_kwd=x4&pk_content=x5&pk_cid=x6&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: [
      "pk_campaign",
      "pk_source",
      "pk_medium",
      "pk_keyword",
      "pk_kwd",
      "pk_content",
      "pk_cid",
    ],
  },
  {
    trackedUrl: "https://shop.example/p?guce_referrer=x0&guce_referrer_sig=x1&id=7",
    expectedCleanUrl: "https://shop.example/p?id=7",
    expectedRemovedNames: ["guce_referrer", "guce_referrer_sig"],
  },
  {
    trackedUrl:
      "https://www.amazon.com/dp/B000000000?ref_=x0&pd_rd_i=x1&pd_rd_r=x2&pd_rd_w=x3&pd_rd_wg=x4&pf_rd_i=x5&pf_rd_m=x6&pf_rd_p=x7&pf_rd_r=x8&pf_rd_s=x9&pf_rd_t=x10&content-id=x11&qid=x12&sr=x13&sprefix=x14&crid=x15&dib=x16&dib_tag=x17&social_share=x18&tag=writer-20&linkCode=ll1&th=1",
    expectedCleanUrl: "https://www.amazon.com/dp/B000000000?tag=writer-20&linkCode=ll1&th=1",
    expectedRemovedNames: [
      "ref_",
      "pd_rd_i",
      "pd_rd_r",
      "pd_rd_w",
      "pd_rd_wg",
      "pf_rd_i",
      "pf_rd_m",
      "pf_rd_p",
      "pf_rd_r",
      "pf_rd_s",
      "pf_rd_t",
      "content-id",
      "qid",
      "sr",
      "sprefix",
      "crid",
      "dib",
      "dib_tag",
      "social_share",
    ],
  },
  {
    trackedUrl: "https://www.amazon.co.uk/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.co.uk/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.de/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.de/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.fr/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.fr/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.it/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.it/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.es/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.es/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.ca/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.ca/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.co.jp/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.co.jp/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.in/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.in/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.com.au/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.com.au/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.com.mx/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.com.mx/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.com.br/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.com.br/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.nl/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.nl/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.se/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.se/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.pl/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.pl/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.com.be/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.com.be/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.amazon.ie/s?pd_rd_r=x0&qid=x1&k=kettle&tag=writer-21",
    expectedCleanUrl: "https://www.amazon.ie/s?k=kettle&tag=writer-21",
    expectedRemovedNames: ["pd_rd_r", "qid"],
  },
  {
    trackedUrl: "https://www.ebay.com/itm/123?_trkparms=x0&_trksid=x1&campid=533&var=4",
    expectedCleanUrl: "https://www.ebay.com/itm/123?campid=533&var=4",
    expectedRemovedNames: ["_trkparms", "_trksid"],
  },
  {
    trackedUrl: "https://www.ebay.co.uk/itm/123?_trkparms=x0&_trksid=x1&campid=533&var=4",
    expectedCleanUrl: "https://www.ebay.co.uk/itm/123?campid=533&var=4",
    expectedRemovedNames: ["_trkparms", "_trksid"],
  },
  {
    trackedUrl: "https://www.ebay.de/itm/123?_trkparms=x0&_trksid=x1&campid=533&var=4",
    expectedCleanUrl: "https://www.ebay.de/itm/123?campid=533&var=4",
    expectedRemovedNames: ["_trkparms", "_trksid"],
  },
  {
    trackedUrl: "https://www.ebay.fr/itm/123?_trkparms=x0&_trksid=x1&campid=533&var=4",
    expectedCleanUrl: "https://www.ebay.fr/itm/123?campid=533&var=4",
    expectedRemovedNames: ["_trkparms", "_trksid"],
  },
  {
    trackedUrl: "https://www.ebay.it/itm/123?_trkparms=x0&_trksid=x1&campid=533&var=4",
    expectedCleanUrl: "https://www.ebay.it/itm/123?campid=533&var=4",
    expectedRemovedNames: ["_trkparms", "_trksid"],
  },
  {
    trackedUrl: "https://www.ebay.es/itm/123?_trkparms=x0&_trksid=x1&campid=533&var=4",
    expectedCleanUrl: "https://www.ebay.es/itm/123?campid=533&var=4",
    expectedRemovedNames: ["_trkparms", "_trksid"],
  },
  {
    trackedUrl: "https://www.ebay.ca/itm/123?_trkparms=x0&_trksid=x1&campid=533&var=4",
    expectedCleanUrl: "https://www.ebay.ca/itm/123?campid=533&var=4",
    expectedRemovedNames: ["_trkparms", "_trksid"],
  },
  {
    trackedUrl: "https://www.ebay.com.au/itm/123?_trkparms=x0&_trksid=x1&campid=533&var=4",
    expectedCleanUrl: "https://www.ebay.com.au/itm/123?campid=533&var=4",
    expectedRemovedNames: ["_trkparms", "_trksid"],
  },
  {
    trackedUrl: "https://www.youtube.com/watch?pp=x0&v=dQw4w9WgXcQ",
    expectedCleanUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    expectedRemovedNames: ["pp"],
  },
  {
    trackedUrl: "https://www.linkedin.com/posts/x?lipi=x0&rcm=x1&trackingId=x2&refId=abc",
    expectedCleanUrl: "https://www.linkedin.com/posts/x?refId=abc",
    expectedRemovedNames: ["lipi", "rcm", "trackingId"],
  },
  {
    trackedUrl: "https://www.instagram.com/p/xyz/?igsh=x0&img_index=2",
    expectedCleanUrl: "https://www.instagram.com/p/xyz/?img_index=2",
    expectedRemovedNames: ["igsh"],
  },
  {
    trackedUrl: "https://x.com/user/status/1?s=x0&t=x1&ref_src=x2&ref_url=x3&lang=en",
    expectedCleanUrl: "https://x.com/user/status/1?lang=en",
    expectedRemovedNames: ["s", "t", "ref_src", "ref_url"],
  },
  {
    trackedUrl: "https://twitter.com/user/status/1?s=x0&t=x1&lang=en",
    expectedCleanUrl: "https://twitter.com/user/status/1?lang=en",
    expectedRemovedNames: ["s", "t"],
  },
  {
    trackedUrl: "https://www.facebook.com/story.php?mibextid=x0&__tn__=x1&story_fbid=1&id=2",
    expectedCleanUrl: "https://www.facebook.com/story.php?story_fbid=1&id=2",
    expectedRemovedNames: ["mibextid", "__tn__"],
  },
  {
    trackedUrl:
      "https://www.reddit.com/r/a/comments/1?share_id=x0&correlation_id=x1&ref_campaign=x2&ref_source=x3&context=3",
    expectedCleanUrl: "https://www.reddit.com/r/a/comments/1?context=3",
    expectedRemovedNames: ["share_id", "correlation_id", "ref_campaign", "ref_source"],
  },
  {
    trackedUrl:
      "https://www.tiktok.com/@a/video/1?_r=x0&_t=x1&is_from_webapp=x2&sender_device=x3&lang=en",
    expectedCleanUrl: "https://www.tiktok.com/@a/video/1?lang=en",
    expectedRemovedNames: ["_r", "_t", "is_from_webapp", "sender_device"],
  },
  {
    trackedUrl:
      "https://www.aliexpress.com/item/1.html?spm=x0&scm=x1&pvid=x2&algo_pvid=x3&algo_expid=x4&algo_exp_id=x5&btsid=x6&ws_ab_test=x7&aff_fcid=writer",
    expectedCleanUrl: "https://www.aliexpress.com/item/1.html?aff_fcid=writer",
    expectedRemovedNames: [
      "spm",
      "scm",
      "pvid",
      "algo_pvid",
      "algo_expid",
      "algo_exp_id",
      "btsid",
      "ws_ab_test",
    ],
  },
  {
    trackedUrl: "https://www.alibaba.com/item?spm=x0&scm=x1&id=7",
    expectedCleanUrl: "https://www.alibaba.com/item?id=7",
    expectedRemovedNames: ["spm", "scm"],
  },
  {
    trackedUrl: "https://item.taobao.com/item?spm=x0&scm=x1&id=7",
    expectedCleanUrl: "https://item.taobao.com/item?id=7",
    expectedRemovedNames: ["spm", "scm"],
  },
  {
    trackedUrl: "https://detail.tmall.com/item?spm=x0&scm=x1&id=7",
    expectedCleanUrl: "https://detail.tmall.com/item?id=7",
    expectedRemovedNames: ["spm", "scm"],
  },
  {
    trackedUrl: "https://www.transfernow.net/dl?fbclid=x0&utm_source=a&utm_medium=b&utm_campaign=c",
    expectedCleanUrl: "https://www.transfernow.net/dl?utm_source=a&utm_medium=b&utm_campaign=c",
    expectedRemovedNames: ["fbclid"],
  },
  {
    trackedUrl: "https://www.sendgb.com/dl?fbclid=x0&utm_source=a&utm_medium=b&utm_campaign=c",
    expectedCleanUrl: "https://www.sendgb.com/dl?utm_source=a&utm_medium=b&utm_campaign=c",
    expectedRemovedNames: ["fbclid"],
  },
  {
    trackedUrl:
      "https://canadacompanyregistry.com/dl?fbclid=x0&utm_source=a&utm_medium=b&utm_campaign=c",
    expectedCleanUrl:
      "https://canadacompanyregistry.com/dl?utm_source=a&utm_medium=b&utm_campaign=c",
    expectedRemovedNames: ["fbclid"],
  },
  {
    trackedUrl: "https://www.onet.pl/dl?fbclid=x0&utm_source=a&utm_medium=b&utm_campaign=c",
    expectedCleanUrl: "https://www.onet.pl/dl?utm_source=a&utm_medium=b&utm_campaign=c",
    expectedRemovedNames: ["fbclid"],
  },
  {
    trackedUrl: "https://app.plex.tv/dl?fbclid=x0&utm_source=a&utm_medium=b&utm_campaign=c",
    expectedCleanUrl: "https://app.plex.tv/dl?utm_source=a&utm_medium=b&utm_campaign=c",
    expectedRemovedNames: ["fbclid"],
  },
  {
    trackedUrl: "https://www.greenbuildingadvisor.com/article/a?fbclid=x0&oly_enc_id=abc",
    expectedCleanUrl: "https://www.greenbuildingadvisor.com/article/a?oly_enc_id=abc",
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
  "https://info.sender.example/UnsubscribePage.html?mkt_unsubscribe=1&mkt_tok=abc",
  "https://info.sender.example/unsubscribe-page.html?utm_source=a&mkt_tok=abc",
  "https://info.sender.example/preferences.html?mkt_unsubscribe=1&mkt_tok=abc",
  "https://info.sender.example/index.php/email/emailWebview?mkt_tok=abc",
  "https://x.com/i/redirect?url=https%3A%2F%2Fx.com%2Fuser&t=1+17&cn=abc&sig=def",
  "https://shop.example/p?irclickid=abc&awc=1_2&cjevent=def&ranMID=42",
  "https://shop.example/size?s=12&t=xl&sr=1&igsh=1&pp=20",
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
