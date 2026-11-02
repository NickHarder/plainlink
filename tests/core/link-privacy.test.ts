/** A link's referrer policy: capped so another site learns only the page's origin, never loosened. */
import { describe, expect, it } from "vitest";

import { trimmedReferrerPolicy } from "../../src/core/link-privacy.ts";

describe("trimmedReferrerPolicy", () => {
  it.each(["", "unsafe-url", "no-referrer-when-downgrade", "origin-when-cross-origin"])(
    "[GR-01] caps %j at the origin for other sites",
    (leakyPolicy) => {
      expect(trimmedReferrerPolicy(leakyPolicy)).toBe("strict-origin-when-cross-origin");
    },
  );

  it.each([
    "no-referrer",
    "same-origin",
    "origin",
    "strict-origin",
    "strict-origin-when-cross-origin",
  ])("[GR-01] leaves the stricter %j as the page set it", (strictPolicy) => {
    expect(trimmedReferrerPolicy(strictPolicy)).toBeUndefined();
  });

  it("[GR-01] treats an unknown value as the browser does, as no policy, and caps it", () => {
    expect(trimmedReferrerPolicy("made-up")).toBe("strict-origin-when-cross-origin");
  });
});
