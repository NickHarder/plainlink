/** The rule builder: the dynamic DNR rule the background writes from the rule data. */
import { describe, expect, it } from "vitest";

import {
  buildDynamicRules,
  buildGlobalRedirectRule,
  buildRedirectRules,
  framesOfSitesOffRuleId,
  globalRedirectRuleId,
  siteOffRuleId,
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
      const keptThere = hostRule.keptParameters?.map((parameter) => parameter.name) ?? [];
      expect(builtRule?.action.redirect?.transform?.queryTransform?.removeParams).toEqual(
        [...globalNames, ...hostRule.parameters.map((parameter) => parameter.name)].filter(
          (name) => !keptThere.includes(name),
        ),
      );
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

describe("buildDynamicRules", () => {
  it("[DR-03] adds no site-off rule while no site is off", () => {
    const dynamicRules = buildDynamicRules(trackingRuleData, {
      disabledHosts: [],
      keptParameters: {},
      customParameters: [],
    });
    // Addresses left whole have allow rules of their own, on by default since 2026-12-22.
    const ruleIds = dynamicRules.map((dynamicRule) => dynamicRule.id);
    expect(ruleIds).not.toContain(siteOffRuleId);
    expect(ruleIds).not.toContain(framesOfSitesOffRuleId);
  });

  it("[DR-03] adds one allow rule for the sites turned off, above every redirect", () => {
    const dynamicRules = buildDynamicRules(trackingRuleData, {
      disabledHosts: ["news.example", "shop.example"],
      keptParameters: {},
      customParameters: [],
    });
    const allowRule = dynamicRules.find((dynamicRule) => dynamicRule.id === siteOffRuleId);
    expect(allowRule?.action.type).toBe("allow");
    expect(allowRule?.condition.requestDomains).toEqual(["news.example", "shop.example"]);
    expect(allowRule?.condition.resourceTypes).toEqual(["main_frame", "sub_frame"]);
    const highestRedirectPriority = Math.max(
      ...dynamicRules
        .filter((dynamicRule) => dynamicRule.action.type === "redirect")
        .map((dynamicRule) => dynamicRule.priority ?? 1),
    );
    expect(allowRule?.priority).toBeGreaterThan(highestRedirectPriority);
    const ruleIds = dynamicRules.map((dynamicRule) => dynamicRule.id);
    expect(new Set(ruleIds).size).toBe(ruleIds.length);
  });

  it("[DR-03] leaves the frames inside a site turned off alone too, whoever serves them", () => {
    const dynamicRules = buildDynamicRules(trackingRuleData, {
      disabledHosts: ["shop.example"],
      keptParameters: {},
      customParameters: [],
    });
    const framesRule = dynamicRules.find((rule) => rule.id === framesOfSitesOffRuleId);
    expect(framesRule?.condition).toEqual({
      resourceTypes: ["sub_frame"],
      initiatorDomains: ["shop.example"],
    });
  });
});
