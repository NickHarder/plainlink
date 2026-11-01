/** EC-02: what must never change, and the names that must never be removed everywhere. */
import { describe, expect, it } from "vitest";

import { cleanForSite } from "../../src/core/clean-url.ts";
import { trackingRuleData } from "../../src/rules/data.ts";
import { functionalParameterNames, mustNotTouchUrls } from "./cases.ts";

describe("the must-not-touch corpus", () => {
  it.each(mustNotTouchUrls)("[GR-01] leaves %s byte for byte", (untouchedUrl) => {
    expect(cleanForSite(untouchedUrl, trackingRuleData)).toEqual({
      url: untouchedUrl,
      removed: [],
    });
  });

  it("[GR-01] has no functional name on the global list", () => {
    const globalNames = new Set(
      trackingRuleData.globalParameters.map((parameter) => parameter.name),
    );
    const functionalNamesListedGlobally = functionalParameterNames.filter((functionalName) =>
      globalNames.has(functionalName),
    );
    expect(functionalNamesListedGlobally).toEqual([]);
  });

  it("[GR-02] names a source for every entry of the rule data", () => {
    const everyParameter = [
      ...trackingRuleData.globalParameters,
      ...trackingRuleData.hostRules.flatMap((hostRule) => hostRule.parameters),
    ];
    const parametersWithoutASource = everyParameter.filter(
      (parameter) => parameter.source.trim() === "",
    );
    expect(parametersWithoutASource).toEqual([]);
  });
});
