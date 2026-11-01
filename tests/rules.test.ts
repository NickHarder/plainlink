/** The rule builder: the dynamic DNR rule the background writes from the rule data. */
import { describe, expect, it } from "vitest";

import { buildGlobalRedirectRule, globalRedirectRuleId } from "../src/core/dnr-rules.ts";
import { globalTrackingParameterNames } from "../src/rules/data.ts";

describe("buildGlobalRedirectRule", () => {
  const globalRule = buildGlobalRedirectRule(globalTrackingParameterNames);

  it("[GR-02] removes exactly the names in the rule data", () => {
    expect(globalRule.action.redirect?.transform?.queryTransform?.removeParams).toEqual([
      ...globalTrackingParameterNames,
    ]);
  });

  it("[DR-01] applies to page and frame navigations only", () => {
    expect(globalRule.condition.resourceTypes).toEqual(["main_frame", "sub_frame"]);
  });

  it("[DR-01] is a redirect with the global rule's id and the lowest priority", () => {
    expect(globalRule.action.type).toBe("redirect");
    expect(globalRule.id).toBe(globalRedirectRuleId);
    expect(globalRule.priority).toBe(1);
  });

  it("[GR-02] holds no wildcard, which the browser would match literally", () => {
    const wildcardNames = globalTrackingParameterNames.filter((name) => name.includes("*"));
    expect(wildcardNames).toEqual([]);
  });
});
