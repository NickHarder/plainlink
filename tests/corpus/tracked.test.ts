/** EC-01: every tracked URL in the corpus becomes exactly its clean URL. */
import { describe, expect, it } from "vitest";

import { cleanForSite } from "../../src/core/clean-url.ts";
import { trackingRuleData } from "../../src/rules/data.ts";
import { trackedCases } from "./cases.ts";

describe("the tracked corpus", () => {
  it.each(trackedCases)("[DR-01] cleans $trackedUrl", (trackedCase) => {
    expect(cleanForSite(trackedCase.trackedUrl, trackingRuleData)).toEqual({
      url: trackedCase.expectedCleanUrl,
      removed: trackedCase.expectedRemovedNames,
    });
  });

  it("[GR-02] has a case removing every name of the rule data", () => {
    const namesRemovedByTheCorpus = new Set(
      trackedCases.flatMap((trackedCase) => trackedCase.expectedRemovedNames),
    );
    const everyListedName = [
      ...trackingRuleData.globalParameters.map((parameter) => parameter.name),
      ...trackingRuleData.hostRules.flatMap((hostRule) =>
        hostRule.parameters.map((parameter) => parameter.name),
      ),
    ];
    const namesWithoutACase = everyListedName.filter(
      (listedName) => !namesRemovedByTheCorpus.has(listedName),
    );
    expect(namesWithoutACase).toEqual([]);
  });

  it("[GR-02] has a case for every host with its own rule", () => {
    const hostsWithACase = trackingRuleData.hostRules
      .map((hostRule) => hostRule.host)
      .filter((host) =>
        trackedCases.some((trackedCase) => {
          const caseHost = new URL(trackedCase.trackedUrl).hostname;
          return caseHost === host || caseHost.endsWith(`.${host}`);
        }),
      );
    expect(hostsWithACase).toEqual(trackingRuleData.hostRules.map((hostRule) => hostRule.host));
  });
});
