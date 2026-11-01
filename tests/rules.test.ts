/** The rule builder: the dynamic DNR rule the background writes from the rule data. */
import { describe, expect, it } from "vitest";

import {
  buildGlobalRedirectRule,
  buildRedirectRules,
  globalRedirectRuleId,
} from "../src/core/dnr-rules.ts";
import { globalTrackingParameterNames, trackingRuleData } from "../src/rules/data.ts";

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

describe("buildRedirectRules", () => {
  const redirectRules = buildRedirectRules(trackingRuleData);
  const hostRuleHosts = trackingRuleData.hostRules.map((hostRule) => hostRule.host);
  const globalNames = trackingRuleData.globalParameters.map((parameter) => parameter.name);

  it("[DR-01] writes one global rule and one rule per host", () => {
    expect(redirectRules).toHaveLength(1 + trackingRuleData.hostRules.length);
    const ruleIds = redirectRules.map((redirectRule) => redirectRule.id);
    expect(new Set(ruleIds).size).toBe(ruleIds.length);
  });

  it("[DR-01] excludes every host with its own rule from the global rule", () => {
    const [globalRule] = redirectRules;
    expect(globalRule?.id).toBe(globalRedirectRuleId);
    expect(globalRule?.condition.excludedRequestDomains).toEqual(hostRuleHosts);
  });

  it("[DR-01] gives each host rule the global names and its own, above the global priority", () => {
    for (const hostRule of trackingRuleData.hostRules) {
      const builtRule = redirectRules.find((redirectRule) =>
        redirectRule.condition.requestDomains?.includes(hostRule.host),
      );
      expect(builtRule?.condition.requestDomains).toEqual([hostRule.host]);
      expect(builtRule?.action.redirect?.transform?.queryTransform?.removeParams).toEqual([
        ...globalNames,
        ...hostRule.parameters.map((parameter) => parameter.name),
      ]);
      expect(builtRule?.priority).toBeGreaterThan(1);
      expect(builtRule?.condition.resourceTypes).toEqual(["main_frame", "sub_frame"]);
    }
  });

  it("[GR-02] holds no wildcard in any rule", () => {
    const everyRemovedName = redirectRules.flatMap(
      (redirectRule) => redirectRule.action.redirect?.transform?.queryTransform?.removeParams ?? [],
    );
    expect(everyRemovedName.filter((removedName) => removedName.includes("*"))).toEqual([]);
  });
});
