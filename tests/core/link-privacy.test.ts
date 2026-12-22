/** A link's referrer policy: capped so another site learns only the page's origin, never loosened. */
import { describe, expect, it } from "vitest";

import { trimmedMetaReferrerPolicy, trimmedReferrerPolicy } from "../../src/core/link-privacy.ts";

describe("trimmedReferrerPolicy", () => {
  it.each(["unsafe-url", "no-referrer-when-downgrade", " Unsafe-URL "])(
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
    "origin-when-cross-origin",
  ])("[GR-01] leaves the stricter %j as the page set it", (strictPolicy) => {
    expect(trimmedReferrerPolicy(strictPolicy)).toBeUndefined();
  });

  // Regression (2026-12-22): a policy written on a link with none, or one the browser ignores,
  // overrode a stricter one the page set for itself, and told other sites its origin.
  it.each(["", "made-up"])("[GR-01] never writes a policy over the page's own for %j", (none) => {
    expect(trimmedReferrerPolicy(none)).toBeUndefined();
  });

  it("[GR-01] knows a meta's old name for the leaky policy", () => {
    expect(trimmedMetaReferrerPolicy("always")).toBe("strict-origin-when-cross-origin");
    expect(trimmedMetaReferrerPolicy("never")).toBeUndefined();
  });
});
